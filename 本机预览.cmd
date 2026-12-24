@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" "tools\build.py" --preview --watch --open
) else (
    python "tools\build.py" --preview --watch --open
)
if errorlevel 1 (
    echo See BUILD.md to check Blender, Git LFS, Python and Node.js.
    pause
)
endlocal
