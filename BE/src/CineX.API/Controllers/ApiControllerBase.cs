using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Common;

namespace CineX.API.Controllers;

[ApiController]
[Produces("application/json")]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>ID người dùng đăng nhập (claim sub); null nếu khách vãng lai.</summary>
    protected int? CurrentUserId
        => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    protected int RequiredUserId => CurrentUserId ?? throw new InvalidOperationException("Endpoint yêu cầu đăng nhập.");

    protected IActionResult FromResult<T>(OperationResult<T> result, Func<T, IActionResult>? onSuccess = null)
        => result.IsSuccess ? (onSuccess ?? (v => Ok(v)))(result.Value!) : Problem(result.Error!);

    protected IActionResult FromResult(OperationResult result)
        => result.IsSuccess ? NoContent() : Problem(result.Error!);

    protected ObjectResult Problem(OperationError error)
    {
        var status = error.Type switch
        {
            ErrorType.Validation => StatusCodes.Status400BadRequest,
            ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorType.Forbidden => StatusCodes.Status403Forbidden,
            ErrorType.NotFound => StatusCodes.Status404NotFound,
            ErrorType.Conflict => StatusCodes.Status409Conflict,
            ErrorType.Unavailable => StatusCodes.Status503ServiceUnavailable,
            _ => StatusCodes.Status500InternalServerError,
        };
        ProblemDetails details = error.Details is { Count: > 0 }
            ? new ValidationProblemDetails(error.Details.ToDictionary(kv => kv.Key, kv => kv.Value))
            : new ProblemDetails();
        details.Status = status;
        details.Title = error.Message;
        details.Detail = error.Message;
        details.Instance = HttpContext.Request.Path;
        details.Extensions["code"] = error.Code;
        return new ObjectResult(details) { StatusCode = status, ContentTypes = { "application/problem+json" } };
    }

    protected static FileUpload? ToUpload(IFormFile? file)
        => file is null || file.Length == 0 ? null : new FileUpload(file.OpenReadStream(), file.FileName, file.ContentType, file.Length);
}
