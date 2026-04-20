@echo off
echo Initializing Git repository...
git init

echo.
echo Adding files to staging...
git add .

echo.
echo Committing files...
git commit -m "feat: implement premium OTP email verification system using EmailJS"

echo.
echo Renaming branch to main...
git branch -M main

echo.
echo Adding remote origin (https://github.com/Finu-call/habit.git)...
git remote add origin https://github.com/Finu-call/habit.git 2>nul
git remote set-url origin https://github.com/Finu-call/habit.git

echo.
echo Pulling latest changes from GitHub...
git pull origin main --rebase

echo.
echo Pushing to GitHub...
git push -u origin main

echo.
echo Done! Press any key to exit.
pause
