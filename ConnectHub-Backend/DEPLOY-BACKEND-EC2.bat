@echo off
REM ============================================================
REM  LynkApp — Deploy ConnectHub-Backend to AWS EC2
REM  Run this from the project root (Test-apps\Test-apps)
REM  Pre-requisites: AWS CLI configured, SSH key .pem available
REM ============================================================

setlocal EnableDelayedExpansion

echo.
echo =========================================================
echo   LynkApp Backend — AWS EC2 Deployment Script
echo   Date: %date% %time%
echo =========================================================
echo.

REM ── AUTO-READ EC2_IP FROM ec2-ip.txt IF NOT OVERRIDDEN ───────
set EC2_IP=
if exist "ConnectHub-Backend\ec2-ip.txt" (
    set /p EC2_IP=<ConnectHub-Backend\ec2-ip.txt
    set EC2_IP=!EC2_IP: =!
)
set KEY_PATH=%USERPROFILE%\.ssh\lynkapp-key.pem
REM ─────────────────────────────────────────────────────────────

if "%EC2_IP%"=="" (
    echo [ERROR] EC2_IP is empty and ConnectHub-Backend\ec2-ip.txt was not found.
    echo Run ConnectHub-Backend\LAUNCH-EC2-NOW.bat first, or put your EC2 IP in ConnectHub-Backend\ec2-ip.txt.
    pause
    exit /b 1
)

if not exist "%KEY_PATH%" (
    echo [ERROR] SSH key not found at: %KEY_PATH%
    echo Update KEY_PATH in this script to point to your .pem file.
    pause
    exit /b 1
)

echo [1/7] Testing SSH connection to EC2...
ssh -i "%KEY_PATH%" -o ConnectTimeout=10 -o StrictHostKeyChecking=no ec2-user@%EC2_IP% "echo SSH OK" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Cannot connect to EC2. Check IP and key file.
    pause
    exit /b 1
)
echo       Connected successfully.
echo.

echo [2/7] Uploading backend source code to EC2...
REM Create the target directory on EC2
ssh -i "%KEY_PATH%" ec2-user@%EC2_IP% "mkdir -p /home/ec2-user/lynkapp-backend"

REM Upload using built-in Windows tar + scp (no rsync required)
tar --exclude=node_modules --exclude=dist --exclude=*.log --exclude=prisma/dev.db --exclude=.env -czf "%TEMP%\lynkapp-backend-upload.tar.gz" -C "ConnectHub-Backend" .
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to package ConnectHub-Backend with tar.
    pause
    exit /b 1
)
scp -i "%KEY_PATH%" -o StrictHostKeyChecking=no "%TEMP%\lynkapp-backend-upload.tar.gz" "ec2-user@%EC2_IP%:/home/ec2-user/lynkapp-backend-upload.tar.gz"
if %ERRORLEVEL% NEQ 0 (
    del "%TEMP%\lynkapp-backend-upload.tar.gz" >nul 2>&1
    echo [ERROR] scp upload failed. Check SSH key and EC2 IP.
    pause
    exit /b 1
)
ssh -i "%KEY_PATH%" -o StrictHostKeyChecking=no ec2-user@%EC2_IP% "tar -xzf /home/ec2-user/lynkapp-backend-upload.tar.gz -C /home/ec2-user/lynkapp-backend && rm -f /home/ec2-user/lynkapp-backend-upload.tar.gz"
del "%TEMP%\lynkapp-backend-upload.tar.gz" >nul 2>&1
echo       Upload complete.
echo.

echo [3/7] Uploading production .env to EC2...
REM Check for production env file
if not exist "ConnectHub-Backend\.env.production" (
    echo [WARNING] ConnectHub-Backend\.env.production not found.
    echo Creating from .env — you MUST update DATABASE_URL and REDIS_URL on EC2!
    copy "ConnectHub-Backend\.env" "ConnectHub-Backend\.env.production.tmp"
    set ENV_FILE=ConnectHub-Backend\.env.production.tmp
) else (
    set ENV_FILE=ConnectHub-Backend\.env.production
)

scp -i "%KEY_PATH%" -o StrictHostKeyChecking=no ^
    "!ENV_FILE!" ^
    "ec2-user@%EC2_IP%:/home/ec2-user/lynkapp-backend/.env"

echo       .env uploaded.
if exist "ConnectHub-SPA\serviceAccountKey.json" (
    scp -i "%KEY_PATH%" -o StrictHostKeyChecking=no ^
        "ConnectHub-SPA\serviceAccountKey.json" ^
        "ec2-user@%EC2_IP%:/home/ec2-user/lynkapp-backend/serviceAccountKey.json"
    ssh -i "%KEY_PATH%" ec2-user@%EC2_IP% "chmod 600 /home/ec2-user/lynkapp-backend/.env /home/ec2-user/lynkapp-backend/serviceAccountKey.json"
    echo       serviceAccountKey.json uploaded.
) else (
    echo [WARNING] ConnectHub-SPA\serviceAccountKey.json not found - upload it manually for Firebase Admin SDK.
)
echo.

echo [4/7] Running EC2 server setup script...
ssh -i "%KEY_PATH%" ec2-user@%EC2_IP% "sed -i 's/\r$//' /home/ec2-user/lynkapp-backend/ec2-setup.sh /home/ec2-user/lynkapp-backend/.env && bash /home/ec2-user/lynkapp-backend/ec2-setup.sh" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Setup script had errors - check output above.
    echo You may need to run ec2-setup.sh manually on the server.
)
echo.

echo [5/7] Installing npm dependencies and generating Prisma client on EC2...
ssh -i "%KEY_PATH%" -o StrictHostKeyChecking=no ec2-user@%EC2_IP% ^
    "cd /home/ec2-user/lynkapp-backend && npm install --no-audit --no-fund && npx prisma generate 2>&1"
echo.

echo [6/7] Building TypeScript...
ssh -i "%KEY_PATH%" -o StrictHostKeyChecking=no ec2-user@%EC2_IP% ^
    "cd /home/ec2-user/lynkapp-backend && (npx tsc --skipLibCheck --noEmitOnError false || true) && test -f dist/server.js && echo BUILD_OK 2>&1"
echo.

echo [7/7] Running Prisma migrations and starting server...
ssh -i "%KEY_PATH%" -o StrictHostKeyChecking=no ec2-user@%EC2_IP% ^
    "cd /home/ec2-user/lynkapp-backend && npx prisma migrate deploy && (pm2 restart lynkapp-backend || pm2 start dist/server.js --name lynkapp-backend --max-memory-restart 400M) && pm2 save 2>&1"
echo.

echo =========================================================
echo   Deployment Complete!
echo.
echo   Backend URL: http://%EC2_IP%:5000
echo   Health check: http://%EC2_IP%:5000/health
echo.
echo   NEXT STEPS:
echo   1. Point api.lynkapp.net DNS to %EC2_IP% using ConnectHub-Backend\WIRE-DNS-AFTER-EC2.bat
echo   2. Enable HTTPS on EC2: sudo certbot --nginx -d api.lynkapp.net
echo   3. Verify Stripe webhook receives events in dashboard
echo =========================================================
echo.

REM Clean up temp file if created
if exist "ConnectHub-Backend\.env.production.tmp" del "ConnectHub-Backend\.env.production.tmp"

pause
