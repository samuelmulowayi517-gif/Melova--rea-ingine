"""MELOVA REA Video bridge — local/container service.
Runs the official rea-video CLI and returns the generated analysis bundle.
Do not expose this service publicly without authentication, quotas and storage controls.
"""
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pathlib import Path
import tempfile, subprocess, zipfile, shutil, os

app=FastAPI(title="MELOVA REA Video Bridge", version="0.1.0")
allowed=os.getenv("MELOVA_ALLOWED_ORIGIN", "*")
app.add_middleware(CORSMiddleware, allow_origins=[allowed] if allowed!="*" else ["*"], allow_methods=["GET","POST"], allow_headers=["*"])
MAX_BYTES=500*1024*1024

@app.get('/health')
def health():
    return {"ok":True,"service":"MELOVA REA Video Bridge","version":"0.1.0"}

@app.post('/api/rea/analyze')
async def analyze(video: UploadFile=File(...)):
    name=Path(video.filename or 'reference.mp4').name
    suffix=Path(name).suffix.lower()
    if suffix not in {'.mp4','.mov','.m4v','.webm','.mkv','.avi'}:
        raise HTTPException(400,'Format vidéo non pris en charge.')
    work=Path(tempfile.mkdtemp(prefix='melova_rea_'))
    try:
        source=work/('reference'+suffix)
        total=0
        with source.open('wb') as f:
            while chunk:=await video.read(1024*1024):
                total+=len(chunk)
                if total>MAX_BYTES: raise HTTPException(413,'Vidéo trop volumineuse (limite 500 Mo).')
                f.write(chunk)
        out=work/'rea_output'
        cmd=['rea-video','decompose',str(source),'-o',str(out)]
        try:
            proc=subprocess.run(cmd,capture_output=True,text=True,timeout=1800)
        except FileNotFoundError:
            raise HTTPException(503,'REA Video CLI non installé. Installe le paquet rea-video sur ce serveur.')
        except subprocess.TimeoutExpired:
            raise HTTPException(504,'Analyse REA dépassant 30 minutes.')
        if proc.returncode!=0:
            raise HTTPException(500,'REA a échoué : '+(proc.stderr[-1800:] or proc.stdout[-1800:]))
        if not out.exists(): raise HTTPException(500,'REA a terminé sans produire le dossier de sortie attendu.')
        archive=work/'MELOVA_REA_rapport.zip'
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
            for p in out.rglob('*'):
                if p.is_file(): z.write(p,p.relative_to(out))
            z.writestr('MELOVA_REA_execution.txt', 'Commande: rea-video decompose reference -o rea_output\\n'+proc.stdout[-4000:])
        return FileResponse(archive,filename='MELOVA_REA_rapport.zip',media_type='application/zip')
    finally:
        # Files are packaged before cleanup. For long jobs, replace with durable job storage.
        shutil.rmtree(work,ignore_errors=True)
