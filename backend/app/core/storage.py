from abc import ABC, abstractmethod
from pathlib import Path
from typing import BinaryIO
from uuid import uuid4

from app.core.config import get_settings


class StorageBackend(ABC):
    """Abstract object storage interface for externalizable file persistence."""

    @abstractmethod
    def save(self, file_obj: BinaryIO, filename: str, content_type: str | None = None) -> str:
        """Persist a file and return its storage key."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Delete a stored object by key."""

    @abstractmethod
    def get_url(self, key: str) -> str:
        """Return a retrievable URI or pre-signed URL for a stored object."""


class LocalStorageBackend(StorageBackend):
    """Development-only local filesystem storage backend."""

    def __init__(self, base_path: str) -> None:
        self.base_dir = Path(base_path)

    def save(self, file_obj: BinaryIO, filename: str, content_type: str | None = None) -> str:
        self.base_dir.mkdir(parents=True, exist_ok=True)
        suffix = Path(filename).suffix
        key = f"{uuid4().hex}{suffix}"
        destination = self.base_dir / key
        with destination.open("wb") as handle:
            handle.write(file_obj.read())
        return key

    def delete(self, key: str) -> None:
        target = self.base_dir / key
        if target.exists():
            target.unlink()

    def get_url(self, key: str) -> str:
        return f"local://{key}"


class S3StorageBackend(StorageBackend):
    """AWS S3 storage adapter placeholder ready for boto3 integration."""

    def __init__(self, bucket: str, region: str) -> None:
        if not bucket:
            raise ValueError("AWS_S3_BUCKET must be configured when STORAGE_BACKEND=s3.")
        self.bucket = bucket
        self.region = region

    def save(self, file_obj: BinaryIO, filename: str, content_type: str | None = None) -> str:
        raise NotImplementedError(
            "Install boto3 and wire PutObject to enable live S3 uploads in production."
        )

    def delete(self, key: str) -> None:
        raise NotImplementedError(
            "Install boto3 and wire DeleteObject to enable live S3 deletion in production."
        )

    def get_url(self, key: str) -> str:
        return f"https://{self.bucket}.s3.{self.region}.amazonaws.com/{key}"


def get_storage_backend() -> StorageBackend:
    """Factory returning the configured storage backend."""
    settings = get_settings()
    if settings.storage_backend == "s3":
        return S3StorageBackend(bucket=settings.aws_s3_bucket, region=settings.aws_region)
    return LocalStorageBackend(base_path=settings.storage_local_path)
