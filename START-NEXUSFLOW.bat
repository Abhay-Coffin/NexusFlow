@echo off
title NexusFlow Setup
echo Starting MongoDB with Docker (if Docker is installed)...
docker compose up -d
echo.
echo Installing project dependencies...
call npm install
if not exist .env copy .env.example .env
echo.
echo Seeding demo devices and rules...
call npm run seed
echo.
echo Starting NexusFlow. Open http://localhost:5173
call npm run dev
pause
