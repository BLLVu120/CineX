using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using CineX.Application.Auth.Interfaces;
using CineX.Application.Bookings.Interfaces;
using CineX.Application.Cinemas.Interfaces;
using CineX.Application.Common;
using CineX.Application.Discounts.Interfaces;
using CineX.Application.Foods.Interfaces;
using CineX.Application.Movies.Interfaces;
using CineX.Application.Payments;
using CineX.Application.Reports.Interfaces;
using CineX.Application.Showtimes.Interfaces;
using CineX.Application.Tickets.Interfaces;
using CineX.Application.Users.Interfaces;
using CineX.Infrastructure.Auth;
using CineX.Infrastructure.Bookings;
using CineX.Infrastructure.Cinemas;
using CineX.Infrastructure.Discounts;
using CineX.Infrastructure.Email;
using CineX.Infrastructure.Foods;
using CineX.Infrastructure.Movies;
using CineX.Infrastructure.Payments;
using CineX.Infrastructure.Persistence;
using CineX.Infrastructure.Reports;
using CineX.Infrastructure.Showtimes;
using CineX.Infrastructure.Storage;
using CineX.Infrastructure.Tickets;
using CineX.Infrastructure.Users;

namespace CineX.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        // Schema dùng "timestamp without time zone" và code dùng giờ địa phương (DateTime.Now).
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Thiếu ConnectionStrings:DefaultConnection.");
        services.AddDbContext<CinemaDbContext>(o => o.UseNpgsql(connectionString));

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.Configure<VnPayOptions>(configuration.GetSection(VnPayOptions.SectionName));

        services.AddMemoryCache();
        services.AddSingleton<SeatHoldStore>();
        services.AddSingleton<IPasswordHasher, BcryptPasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddSingleton<IPaymentGateway, VnPayGateway>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddSingleton<IFileStorage, LocalImageStorage>();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserProfileService, UserProfileService>();
        services.AddScoped<IAdminUserService, AdminUserService>();
        services.AddScoped<IMovieCatalogService, MovieCatalogService>();
        services.AddScoped<IAdminMovieService, AdminMovieService>();
        services.AddScoped<IFacilityService, FacilityService>();
        services.AddScoped<IShowtimeManagementService, ShowtimeManagementService>();
        services.AddScoped<IBookingService, BookingService>();
        services.AddScoped<IFoodService, FoodService>();
        services.AddScoped<IDiscountService, DiscountService>();
        services.AddScoped<ITicketService, TicketService>();
        services.AddScoped<IReportService, ReportService>();
        return services;
    }
}
