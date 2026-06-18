@echo off
cd backend
echo Running Prisma Generate...
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
  echo Prisma Generate Failed
  exit /b %ERRORLEVEL%
)

echo Running Prisma DB Push...
call npx prisma db push --accept-data-loss
if %ERRORLEVEL% NEQ 0 (
  echo Prisma DB Push Failed
  exit /b %ERRORLEVEL%
)

echo ✅ Synchronization Complete!
pause
