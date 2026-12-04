from fastapi import status


class CarepointError(Exception):
    """Base domain exception mapped to structured HTTP responses."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "BAD_REQUEST",
    ) -> None:
        self.message = message
        self.status_code = status_code
        self.code = code
        super().__init__(message)


class NotFoundError(CarepointError):
    def __init__(self, message: str = "Resource not found", code: str = "NOT_FOUND") -> None:
        super().__init__(message, status.HTTP_404_NOT_FOUND, code)


class ConflictError(CarepointError):
    def __init__(self, message: str = "Resource conflict", code: str = "CONFLICT") -> None:
        super().__init__(message, status.HTTP_409_CONFLICT, code)


class ForbiddenError(CarepointError):
    def __init__(self, message: str = "Access denied", code: str = "FORBIDDEN") -> None:
        super().__init__(message, status.HTTP_403_FORBIDDEN, code)


class UnauthorizedError(CarepointError):
    def __init__(
        self, message: str = "Authentication required", code: str = "UNAUTHORIZED"
    ) -> None:
        super().__init__(message, status.HTTP_401_UNAUTHORIZED, code)


class ValidationDomainError(CarepointError):
    def __init__(
        self, message: str = "Invalid request", code: str = "VALIDATION_ERROR"
    ) -> None:
        super().__init__(message, status.HTTP_422_UNPROCESSABLE_ENTITY, code)
