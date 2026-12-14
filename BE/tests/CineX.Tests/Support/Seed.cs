using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Persistence;

namespace CineX.Tests.Support;

/// <summary>Tạo nhanh dữ liệu mẫu cho test. Mỗi hàm lưu ngay và trả về thực thể đã có Id.</summary>
public sealed class Seed(CinemaDbContext db) : IAsyncDisposable
{
    private int _counter;
    private int Next() => ++_counter;

    public static DateTime Tomorrow => DateTime.Today.AddDays(1);

    public async Task<T> AddAsync<T>(T entity) where T : class
    {
        db.Add(entity);
        await db.SaveChangesAsync();
        return entity;
    }

    public Task<User> UserAsync(string? email = null, int roleId = SystemRoles.CustomerId, string? status = AccountStatuses.Active,
        string password = "hash:secret", string? fullName = null, string? phone = null)
    {
        var n = Next();
        return AddAsync(new User
        {
            Email = email ?? $"user{n}@test.local",
            Password = password,
            RoleId = roleId,
            Status = status,
            FullName = fullName ?? $"Người dùng {n}",
            PhoneNumber = phone,
        });
    }

    public Task<MovieCategory> CategoryAsync(string? name = null)
        => AddAsync(new MovieCategory { Name = name ?? $"Thể loại {Next()}" });

    public async Task<Movie> MovieAsync(string? title = null, string status = MovieStatuses.Active, DateTime? release = null,
        int minutes = 120, params MovieCategory[] categories)
    {
        if (categories.Length == 0) categories = [await CategoryAsync()];
        return await AddAsync(new Movie
        {
            Title = title ?? $"Phim {Next()}",
            Status = status,
            ReleaseDate = release ?? DateTime.Today.AddDays(-10),
            Duration = TimeSpan.FromMinutes(minutes),
            CategoryId = categories[0].Id,
            Categories = categories.ToList(),
            Director = "Đạo diễn",
            Actor = "Diễn viên",
            Poster = "poster.jpg",
        });
    }

    public Task<Cinema> CinemaAsync(string? name = null)
        => AddAsync(new Cinema { Name = name ?? $"Rạp {Next()}", Location = "Địa chỉ", City = "TP. HCM", Status = "Active" });

    /// <summary>Phòng có các hàng (tên, loại, số ghế); mặc định hàng A thường 5 ghế, B VIP 3 ghế.</summary>
    public async Task<Room> RoomAsync(Cinema? cinema = null, string? name = null, string? status = RoomStatuses.Active,
        params (string Name, string Type, int Seats)[] rows)
    {
        cinema ??= await CinemaAsync();
        if (rows.Length == 0) rows = [("A", RowTypes.Regular, 5), ("B", RowTypes.Vip, 3)];
        var room = new Room { Name = name ?? $"Phòng {Next()}", CinemaId = cinema.Id, NumberOfRows = rows.Length, Status = status };
        foreach (var (rowName, type, count) in rows)
        {
            var row = new Row { RowName = rowName, Type = type, NumberOfColumns = count };
            for (var i = 1; i <= count; i++) row.Seats.Add(new Seat { SeatName = $"{rowName}{i}", Status = SeatStatuses.Available });
            room.Rows.Add(row);
        }
        return await AddAsync(room);
    }

    public Task<Showtime> ShowtimeAsync(Movie movie, Room room, DateTime? date = null, TimeSpan? start = null, TimeSpan? length = null)
    {
        var s = start ?? new TimeSpan(10, 0, 0);
        return AddAsync(new Showtime
        {
            MovieId = movie.Id,
            RoomId = room.Id,
            Date = (date ?? Tomorrow).Date,
            StartTime = s,
            EndTime = s + (length ?? TimeSpan.FromMinutes(135)),
        });
    }

    public Task<FoodAndDrink> FoodAsync(string? name = null, int price = 50_000, int? stock = 10, string status = "Active", string? image = null)
        => AddAsync(new FoodAndDrink { Name = name ?? $"Món {Next()}", Price = price, Quantity = stock, Status = status, Image = image });

    public Task<Discount> DiscountAsync(string code, int percent = 10, DateTime? start = null, DateTime? end = null)
        => AddAsync(new Discount
        {
            Code = code,
            DiscountValue = percent,
            StartDate = start ?? DateTime.Today.AddDays(-1),
            EndDate = end ?? DateTime.Today.AddDays(10),
        });

    /// <summary>Đơn đặt vé cho các ghế đã cho; tổng tiền = 100.000 mỗi ghế nếu không chỉ định.</summary>
    public async Task<Booking> BookingAsync(User user, Showtime showtime, IEnumerable<Seat> seats, string status = BookingStatuses.Pending,
        string? code = null, int? total = null, DateTime? bookedAt = null, Discount? discount = null, FoodAndDrink? food = null)
    {
        var seatList = seats.ToList();
        var booking = new Booking
        {
            UserId = user.Id,
            ShowtimeId = showtime.Id,
            Status = status,
            TicketCode = code ?? $"TC{Next():D6}",
            TotalPrice = total ?? 100_000 * seatList.Count,
            BookingDate = bookedAt ?? DateTime.Now,
        };
        foreach (var seat in seatList) booking.BookingSeatsDetails.Add(new BookingSeatsDetail { SeatId = seat.Id, Price = 100_000 });
        if (food is not null) booking.BookingItems.Add(new BookingItem { FoodAndDrinksId = food.Id, Quantity = 1, Price = food.Price });
        booking.Payments.Add(new Payment { Amount = booking.TotalPrice, DiscountId = discount?.Id });
        return await AddAsync(booking);
    }

    public List<Seat> SeatsOf(Room room) => room.Rows.OrderBy(r => r.RowName).SelectMany(r => r.Seats.OrderBy(s => s.Id)).ToList();

    public ValueTask DisposeAsync() => db.DisposeAsync();
}
