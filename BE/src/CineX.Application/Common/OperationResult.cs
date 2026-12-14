namespace CineX.Application.Common;

public enum ErrorType
{
    Validation,
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict,
    Unavailable
}

public sealed record OperationError(ErrorType Type, string Code, string Message,
    IReadOnlyDictionary<string, string[]>? Details = null);

public sealed class OperationResult<T>
{
    private OperationResult(T? value, OperationError? error)
    {
        Value = value;
        Error = error;
    }

    public bool IsSuccess => Error is null;
    public T? Value { get; }
    public OperationError? Error { get; }

    public static OperationResult<T> Success(T value) => new(value, null);
    public static OperationResult<T> Failure(OperationError error) => new(default, error);

    public static implicit operator OperationResult<T>(OperationError error) => Failure(error);
    public static implicit operator OperationResult<T>(T value) => Success(value);
}

public sealed class OperationResult
{
    private OperationResult(OperationError? error) => Error = error;
    public bool IsSuccess => Error is null;
    public OperationError? Error { get; }
    public static OperationResult Success() => new(null);
    public static OperationResult Failure(OperationError error) => new(error);

    public static implicit operator OperationResult(OperationError error) => Failure(error);
}

/// <summary>Lỗi nghiệp vụ dùng chung. Thông điệp hiển thị trực tiếp cho người dùng (tiếng Việt).</summary>
public static class Errors
{
    public static OperationError NotFound(string message, string code = "not_found")
        => new(ErrorType.NotFound, code, message);

    public static OperationError Validation(string message, string code = "validation_failed",
        IReadOnlyDictionary<string, string[]>? details = null)
        => new(ErrorType.Validation, code, message, details);

    public static OperationError Field(string field, string message)
        => new(ErrorType.Validation, "validation_failed", message,
            new Dictionary<string, string[]> { [field] = [message] });

    public static OperationError Conflict(string message, string code = "conflict")
        => new(ErrorType.Conflict, code, message);

    public static OperationError Unauthorized(string message, string code = "unauthorized")
        => new(ErrorType.Unauthorized, code, message);

    public static OperationError Forbidden(string message, string code = "forbidden")
        => new(ErrorType.Forbidden, code, message);

    public static OperationError Unavailable(string message, string code = "unavailable")
        => new(ErrorType.Unavailable, code, message);
}
