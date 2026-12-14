using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;

namespace CineX.API.Middlewares;

/// <summary>401/403 của JWT trả về ProblemDetails tiếng Việt thay vì body rỗng.</summary>
public static class JwtProblemDetailsEvents
{
    public static JwtBearerEvents Create() => new()
    {
        OnChallenge = async context =>
        {
            context.HandleResponse();
            await Write(context.Response, StatusCodes.Status401Unauthorized, "Vui lòng đăng nhập để tiếp tục.", "unauthorized");
        },
        OnForbidden = context => Write(context.Response, StatusCodes.Status403Forbidden,
            "Bạn không có quyền thực hiện thao tác này.", "forbidden"),
    };

    private static Task Write(HttpResponse response, int status, string title, string code)
    {
        response.StatusCode = status;
        response.ContentType = "application/problem+json";
        return response.WriteAsJsonAsync(new ProblemDetails { Status = status, Title = title, Extensions = { ["code"] = code } });
    }
}
