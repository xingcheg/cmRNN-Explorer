"""Export the IGT subset of a *trusted* cmRNN_public release. No model fitting."""
import argparse, csv, gzip, hashlib, io, json, pickle, shutil, zipfile
from pathlib import Path
from collections import defaultdict
from contextlib import ExitStack

import numpy as np

root = Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser()
ap.add_argument("--release",type=Path,default=root.parent/'cmRNN_public')
ap.add_argument("--check-dir",type=Path,required=True,help='Scratch directory for checking forecasts')
ap.add_argument("--analysis",type=Path,help='Optional original cmRNN project for independent X/S participant checks')
opt = ap.parse_args()
src = opt.release.resolve()
checks = opt.check_dir.resolve()
checks.mkdir(parents=True,exist_ok=True)
out = root/'docs/assets'
out.mkdir(parents=True,exist_ok=True)
manifest = {n:h for line in (src/'resources/files.sha256').read_text().splitlines() for h,n in [line.split('  ',1)]}
def verify(b,h):
    if hashlib.sha256(b).hexdigest()!=h: raise ValueError('Inconsistent input, check the release')
    return b
def raw(n):
    return verify((src/n).read_bytes(),manifest[n])
def rows(n):
    return list(csv.DictReader(io.StringIO(raw(n).decode())))
index = {r['path']:r for r in rows('pretrained/index.csv')}
archives={}
def piece(n):
    r=index[n]
    name='pretrained/'+r['archive']
    if name not in archives:
        verify((src/name).read_bytes(),manifest[name])
        archives[name]=zipfile.ZipFile(src/name)
    return verify(archives[name].read(n),r['sha256'])
def ar(n):
    return np.load(io.BytesIO(piece(n)),allow_pickle=False)
def writejs(name, data):
    (out/(name+'.js')).write_text('globalThis.IGT_'+name.upper()+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)+';\n')
def matrix(x):
    return np.ascontiguousarray(x,dtype='float64').ravel().tolist()
def params(q,keys=None):
    return {k:matrix(q[k]) for k in (keys or q.keys())}
def split(q,n):
    return [{k:matrix(v[i]) for k,v in q.items()} for i in range(n)]
def array_file(id,x):
    np.asarray(x,dtype='<f8').tofile(checks/(id+'.bin'))

# Sort in precisely the same order as algorithm/tasks.py. The subject number restarts by session length.
sessions=sorted(rows('data/igt/sessions.csv'),key=lambda x:x['session_id'])
studies=sorted({r['study'] for r in sessions})
ids={r['session_id']:i for i,r in enumerate(sessions)}
folds=np.zeros(len(sessions),int)
rng=np.random.default_rng(0)
offset=0
for study in studies:
    g=np.array([i for i,r in enumerate(sessions) if r['study']==study])
    folds[rng.permutation(g)]=(np.arange(len(g))+offset)%5
    offset+=len(g)
traces=[dict(id=r['session_id'],s=studies.index(r['study']),scheme=int(r['payoff_scheme']),f=int(folds[i]),a='',g=[],l=[]) for i,r in enumerate(sessions)]
for r in csv.DictReader(io.StringIO(gzip.decompress(raw('data/igt/trials.csv.gz')).decode())):
    t=traces[ids[r['session_id']]]
    assert r['trial']==str(len(t['a'])+1) and r['study']==studies[t['s']] and 'ABCD'[int(r['action'])]==r['deck']
    g,l=map(int,(r['gain'],r['loss']))
    assert g>=0>=l and int(r['reward'])==g+l and r['participant_id']==t['id']
    t['a']+=r['deck']
    t['g'].append(g)
    t['l'].append(l)
lengths=np.array([len(t['a']) for t in traces])
assert len(studies)==10 and len(ids)==617 and lengths.sum()==66525
assert all(len(t['a'])==int(r['n_trials']) for t,r in zip(traces,sessions))
valid=np.arange(150)<lengths[:,None]
loso=rows('results/igt/loso_by_study.csv')
assert [r['study'] for r in loso]==studies
assert sum(int(r['participants'])*int(r['trials']) for r in loso)==66525
writejs('data',dict(studies=studies,sessions=traces,loso=loso))
for n,fn in [('data/igt/README.md','SOURCE-DATA.md'),('LICENSE','LICENSE'),('algorithm/hybrid/source/LICENSE','LICENSE-Apache.txt')]:
    (root/'docs'/fn).write_bytes(raw(n))

models=[]
weights={}
verify_ids={}
scores={r['model']:r for r in rows('results/igt/scores.csv')}
def register(mid,kind,label,param,score,pp,cv=None,byid=None,**extra):
    assert len(pp) in [5,10] and mid not in weights
    for p in pp:
        assert all(np.all(np.isfinite(v)) for v in p.values())
    weights[mid]=pp
    models.append(dict(id=mid,kind=kind,label=label,n=int(param),score=float(score),runs=len(pp)//5,**extra))
    if cv is not None:
        assert cv.shape==(len(pp)//5,617,150)
        array_file(mid,cv[:,valid])
        verify_ids[mid]='trials'
    elif byid is not None and opt.analysis:
        dr,key=byid
        with np.load(opt.analysis/f'analysis/{dr}/results/subject_loglik_main.npz') as ref:
            assert np.array_equal(ref['choices'],lengths)
            array_file(mid,ref[key])
            verify_ids[mid]='sessions'
base='results/igt/bench/igt_'
for name,kind,display in [('stars2P1R','stars','STARS-RL 2P1R'),('stars1P1R','stars','STARS-RL 1P1R'),('vse','vse','VSE'),('orl','orl','ORL')]:
    q=base+'classic_'+name
    theta=json.loads(piece(q+'.json'))['estimates']
    score=scores['vse' if kind=='vse' else display]
    register(name,kind,display,score['parameters'],score['logscore'],[{'t':t} for t in theta],ar(q+'.npz')['cv'])
# Revision with delay, transition frequencies and completion. Its time constant is read from the L1 probe.
retention={int(r['fold']):float(r['retention']) for r in csv.DictReader(io.StringIO(piece('analysis/history/results/extracted.csv').decode()))}
rev=[]
for f in range(5):
    z=ar(f'analysis/revision/fits/test_{f}_after_TC_transition.npz')
    rev.append(dict(t=matrix(z['theta' if 'theta' in z else 'th']),rho=[retention[f]]))
gain=next(float(r['gain']) for r in rows('analysis/revision/data/gains.csv') if r['model']=='TMC' and r['sample']=='test' and r['reference']=='base')
register('revised','rev','Revised STARS-RL',19,float(scores['STARS-RL 2P1R']['logscore'])+gain,rev)

for kind,widths in [('bench',[1,2,3,4,5,6,8]),('gru',[3,8,16,32])]:
    for r in widths:
        display=(f'cmRNN-{r} simplified' if kind=='bench' else f'GRU-{r}')
        q=base+('s_cmrnn_' if kind=='bench' else 'gru_')+str(r)
        # Only these trusted, manifest-checked source files use pickle. Only numeric arrays leave the build.
        p=pickle.loads(piece(q+'_params.pkl'))
        reg=scores[display]
        register(kind+str(r),kind,('cmRNN benchmark' if kind=='bench' else 'GRU'),reg['parameters'],reg['logscore'],split(p,10),ar(q+'.npz')['cv'],r=r)
for row in rows('results/igt/igt_memory.csv'):
    r=int(row['width'])
    z=ar(f'results/igt/igt_memory/width_{r}.npz')
    assert np.array_equal(folds,z['folds'])
    p={'f':z['bi_rnn/unsigmoid_forget']}
    for module,side in [('value','v'),('habit','h')]:
        for layer,keys in [('linear','wb'),('linear_1','uc')]:
            for key,k in zip(keys,'wb'):
                p[key+side]=z['bi_rnn/~_'+module+'_rnn/'+layer+'/'+k]
    register('ann'+str(r),'ann','Memory-ANN',row['parameters'],row['logscore'],split(p,10),z['cv'],r=r)
ladder=json.loads(raw('results/igt/ladder_eval.json'))
for l in (1,2,3):
    for r in (2,4,6,8):
        lev=f'L{l}'
        tag='' if r==4 else f'_r{r}'
        q=ladder['IGT'+tag.upper()][lev]
        p=np.load(io.BytesIO(raw(f'results/weights/{lev}_R{r}.npz')),allow_pickle=False)
        cv=ar(f'results/igt/bench/igt{tag}_ladv_{lev}.npz')['cv']
        register(f'l{l}r{r}','level','cmRNN '+lev,q['k'],q['score'],split(dict(p),5),cv,r=r,l=l)

def best(names):
    candidates=[]
    for n in names:
        z=ar(n)
        candidates.append((float(z['best']),z))
    return min(candidates,key=lambda t:t[0])[1]
# Fold-by-fold validation selection follows analysis/choice/src/evaluate.py.
for row in rows('analysis/choice/results/scores.csv'):
    if row['sample']!='main' or row['model']!='cmRNN-X': continue
    r,l,d=[int(row[k].lstrip('L')) for k in ('R','level','d')]
    pp=[]
    prefix='analysis/choice_control/fits/' if r==4 and d!=8 else f'analysis/choice/fits/r{r}_'
    for f in range(5):
        z=best([prefix+f'L{l}_cross{d}_{start}_f{f}.npz' for start in ['adam','direct','lift'][:2 if l==1 else 3]])
        pp.append(params(z,'Wh Wx b bh bx w h0 U V v bias'.split()))
    register(f'x{l}r{r}d{d}','x',f'cmRNN-X L{l}',row['parameters'],row['nats_per100'],pp,byid=('choice',f'r{r}_l{l}_d{d}'),r=r,l=l,d=d,
             gainCI=[float(row["gain_vs_parent_lo"]),float(row["gain_vs_parent_hi"])])
# Gate parameters follow analysis/policy/src/model.py (GRU, fixed or feedforward).
for row in rows('analysis/policy/results/scores.csv'):
    if row['sample']!='main' or row['gate']=='linear': continue
    r,l,k,gate=int(row['R']),int(row['L']),int(row['K']),row['gate']
    pp=[]
    for f in range(5):
        z=best([f'analysis/policy/fits/main_r{r}_l{l}_{gate}{k}_f{f}_{start}.npz' for start in ['direct','adam','lift'][:2 if l==1 else 3]])
        a=z['x'].ravel().tolist()
        assert len(a)==int(row['parameters'])
        p={}
        def take(key,n): p[key]=a[:n];del a[:n]
        take('Wx',(6+(0,1,3)[l-1]*r)*3*r)
        if l>1:take('Wh',3*r*r)
        for key,n in zip(['bx','bh','h0','w','b'],[3*r,3*r,4*r,k*r,k*4]): take(key,n)
        if gate=='gru':
            for key,n in zip(['Wg','Ug','bg','bhg','g0','V'],[2*r*6,12,6,6,2,2*k]):take(key,n)
        elif gate=='ff':
            den=2*r+1+k
            h=((2*r+4)*6+2+2*k+den//2)//den
            take('Wg',2*r*h);take('bg',h);take('V',h*k)
        else: assert gate=='fixed'
        take('a',k)
        assert not a
        pp.append(p)
    register(f's{l}r{r}{gate}{k}','s',f'cmRNN-S L{l}',row['parameters'],row['nats100'],pp,byid=('policy',f'r{r}_l{l}_{gate}{k}'),r=r,l=l,k=k,gate=gate,
             gainCI=[float(row["gain_lo"]),float(row["gain_hi"])])
for z in archives.values(): z.close()
writejs('models',models)
writejs('weights',weights)
truth=[r for r in rows('analysis/revision/data/rates.csv') if r['sample']=='test' and r['history'] in ('ABCD','ADCD','BAA','ABA','BCD') and r['model'] in ['People','L1','L2','L3','base','TMC']]
(checks/'reference.json').write_text(json.dumps(dict(tests=verify_ids,patterns=truth)))
print('Exported',len(models),'configurations,',sum(len(x) for x in weights.values()),'fits,',len(verify_ids),'independent reference arrays.')
