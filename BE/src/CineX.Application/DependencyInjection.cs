using Microsoft.Extensions.DependencyInjection;

namespace CineX.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Tầng Application chỉ chứa hợp đồng (interface, DTO) và quy tắc nghiệp vụ thuần (static policy);
    /// phần cài đặt cần cơ sở dữ liệu nằm ở Infrastructure.
    /// </summary>
    public static IServiceCollection AddApplication(this IServiceCollection services) => services;
}
