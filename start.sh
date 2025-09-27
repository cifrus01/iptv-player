#!/bin/bash

echo "🚀 Starting IPTV Web Player..."
echo

# Проверяем наличие Python
if command -v python3 &> /dev/null; then
    python3 server.py
elif command -v python &> /dev/null; then
    python server.py
else
    echo "❌ Python не найден!"
    echo "Установите Python с https://www.python.org/downloads/"
    echo
    echo "Альтернативно, вы можете:"
    echo "1. Открыть index.html напрямую в браузере"
    echo "2. Использовать любой другой HTTP сервер"
    echo "3. Использовать расширение браузера для локальных файлов"
    exit 1
fi