using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using CineX.Application.Bookings.Dtos;
using CineX.Application.Bookings.Services;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Bookings;

/// <summary>Truy vấn chi tiết vé dùng chung cho khách và nhân viên soát vé.</summary>
internal static class BookingQueries
{
    public static async Task<BookingDetailDto?> LoadDetailAsync(CinemaDbContext db, Expression<Func<Booking, bool>> predicate,
        CancellationToken cancellationToken)
    {
        var b = await db.Bookings.AsNoTracking().Where(predicate)
            .Select(b => new
            {
                b.Id, b.TicketCode, b.Status, b.TotalPrice, b.BookingDate,
                MovieId = b.Showtime!.MovieId, MovieTitle = b.Showtime.Movie!.Title, b.Showtime.Movie.Poster,
                CinemaName = b.Showtime.Room!.Cinema!.Name, b.Showtime.Room.Cinema.Location, RoomName = b.Showtime.Room.Name,
                b.Showtime.Date, b.Showtime.StartTime, b.Showtime.EndTime,
                Seats = b.BookingSeatsDetails.Select(d => new { d.Seat!.SeatName, d.Seat.Row!.Type, d.Price }).ToList(),
                Items = b.BookingItems.Select(i => new { i.FoodAndDrinks!.Name, i.Quantity, i.Price }).ToList(),
                Discount = b.Payments.Where(p => p.Discount != null).Select(p => new { p.Discount!.Code, p.Discount.DiscountValue }).FirstOrDefault(),
                CustomerName = b.User!.FullName, CustomerPhone = b.User.PhoneNumber,
            })
            .FirstOrDefaultAsync(cancellationToken);
        if (b is null) return null;

        return new BookingDetailDto(b.Id, b.TicketCode, b.MovieId, b.MovieTitle, b.Poster, b.CinemaName, b.Location,
            b.RoomName, b.Date.ToDateOnly(), b.StartTime.ToNullableTimeOnly(), b.EndTime.ToNullableTimeOnly(),
            b.Seats.OrderBy(s => s.SeatName).Select(s => new BookingSeatDto(s.SeatName, s.Type, s.Price)).ToList(),
            b.Items.Select(i => new BookingItemDto(i.Name, i.Quantity, i.Price)).ToList(),
            b.TotalPrice, b.Discount?.Code, b.Discount?.DiscountValue,
            BookingRules.EffectiveStatus(b.Status, b.Date, b.EndTime, DateTime.Now), b.BookingDate,
            b.CustomerName, b.CustomerPhone);
    }
}
