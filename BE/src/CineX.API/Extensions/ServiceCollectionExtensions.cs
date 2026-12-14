using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using CineX.API.Middlewares;
using CineX.Infrastructure.Auth;

namespace CineX.API.Extensions;

public static class ServiceCollectionExtensions
{
    public const string CorsPolicy = "web";
    public const string AuthRateLimit = "auth";

    public static IServiceCollection AddApiServices(this IServiceCollection services, IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        services.AddControllers()
            .AddJsonOptions(o =>
            {
                o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
                o.JsonSerializerOptions.Converters.Add(new TimeOnlyJsonConverter());
            })
            .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = context =>
            {
                var errors = context.ModelState
                    .Where(kv => kv.Value is { Errors.Count: > 0 })
                    .ToDictionary(kv => ToCamelPath(kv.Key),
                        kv => kv.Value!.Errors.Select(e => FriendlyMessage(e.ErrorMessage)).Distinct().ToArray());
                // Lỗi "request field is required" đi kèm lỗi đọc JSON của một trường: chỉ giữ lỗi của trường
                if (errors.Count > 1) errors.Remove("request");
                var problem = new ValidationProblemDetails(errors)
                {
                    Status = StatusCodes.Status400BadRequest,
                    Title = "Dữ liệu không hợp lệ.",
                    Detail = errors.Values.SelectMany(v => v).FirstOrDefault(),
                    Instance = context.HttpContext.Request.Path,
                };
                problem.Extensions["code"] = "validation_failed";
                return new BadRequestObjectResult(problem);
            });

        services.AddProblemDetails();
        services.AddExceptionHandler<GlobalExceptionHandler>();

        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
        if (string.IsNullOrWhiteSpace(jwt.SigningKey) || jwt.SigningKey.Length < 32)
            throw new InvalidOperationException(
                "Thiếu Jwt:SigningKey (tối thiểu 32 ký tự). Đặt bằng user-secrets hoặc biến môi trường Jwt__SigningKey.");

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(o =>
            {
                o.MapInboundClaims = false;
                o.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = jwt.Issuer,
                    ValidAudience = jwt.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
                    ValidateIssuerSigningKey = true,
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromMinutes(1),
                    NameClaimType = System.Security.Claims.ClaimTypes.Name,
                    RoleClaimType = System.Security.Claims.ClaimTypes.Role,
                };
                o.Events = JwtProblemDetailsEvents.Create();
            });
        services.AddAuthorization();

        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        services.AddCors(o => o.AddPolicy(CorsPolicy, p =>
        {
            if (origins.Length > 0) p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
        }));

        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy(AuthRateLimit, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
            o.OnRejected = async (ctx, token) =>
            {
                ctx.HttpContext.Response.ContentType = "application/problem+json";
                await ctx.HttpContext.Response.WriteAsJsonAsync(new ProblemDetails
                {
                    Status = StatusCodes.Status429TooManyRequests,
                    Title = "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
                    Extensions = { ["code"] = "too_many_requests" },
                }, token);
            };
        });

        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(o =>
        {
            o.SwaggerDoc("v1", new OpenApiInfo { Title = "CineX API", Version = "v1" });
            var scheme = new OpenApiSecurityScheme
            {
                Name = "Authorization",
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" },
            };
            o.AddSecurityDefinition("Bearer", scheme);
            o.AddSecurityRequirement(new OpenApiSecurityRequirement { [scheme] = [] });
            var xml = Path.Combine(AppContext.BaseDirectory, "CineX.API.xml");
            if (File.Exists(xml)) o.IncludeXmlComments(xml);
        });
        return services;
    }

    private static string FriendlyMessage(string message)
    {
        if (string.IsNullOrEmpty(message)) return "Giá trị không hợp lệ.";
        if (message.StartsWith("Giờ ")) return message;
        if (message.StartsWith("The JSON value") || message.StartsWith("The value") || message.Contains("could not be converted"))
            return "Giá trị không hợp lệ.";
        if (message.EndsWith("field is required.")) return "Vui lòng nhập dữ liệu.";
        return message;
    }

    /// <summary>"Rows[0].SeatCount" → "rows[0].seatCount", "$.seatIds" → "seatIds".</summary>
    private static string ToCamelPath(string key)
    {
        var trimmed = key.StartsWith("$.") ? key[2..] : key;
        return string.Join('.', trimmed.Split('.').Select(part =>
            part.Length == 0 ? part : char.ToLowerInvariant(part[0]) + part[1..]));
    }
}
