import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import create_app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.delenv("MASSIVE_API_KEY", raising=False)
    monkeypatch.setenv("STATIC_DIR", str(tmp_path / "nostatic"))
    app = create_app(snapshot_interval=0.2)
    with TestClient(app) as c:
        yield c
    db.close_db()
