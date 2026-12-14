using CineX.API.Extensions;
using CineX.Application;
using CineX.Infrastructure;

// Biến trong .env (nếu có) được nạp trước để WebApplication đọc như biến môi trường.
DotEnv.Load();

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApiServices(builder.Configuration, builder.Environment);

var app = builder.Build();
app.UseApiPipeline();
app.Run();

/// <summary>Cho phép test tích hợp tham chiếu tới entry point.</summary>
public partial class Program;
