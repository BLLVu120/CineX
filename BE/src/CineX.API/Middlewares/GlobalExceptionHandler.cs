using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace CineX.API.Middlewares;

/// <summary>Lỗi không lường trước: ghi log, trả ProblemDetails 500 không lộ chi tiết nội bộ.</summary>
public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is OperationCanceledException && httpContext.RequestAborted.IsCancellationRequested) return true;

        logger.LogError(exception, "Lỗi không xử lý được: {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",
            Instance = httpContext.Request.Path,
            Extensions = { ["code"] = "internal_error", ["traceId"] = httpContext.TraceIdentifier },
        }, cancellationToken);
        return true;
    }
}
