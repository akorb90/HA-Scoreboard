FROM python:3.13-slim
WORKDIR /opt/scoreboard
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements.txt
COPY server.py index.html scoreboard.js scoreboard.css ./
CMD ["python", "server.py"]
