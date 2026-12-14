using CineX.Application.Cinemas.Dtos;
using CineX.Application.Common;

namespace CineX.Application.Cinemas.Interfaces;

/// <summary>Quản lý rạp, phòng chiếu và sơ đồ ghế.</summary>
public interface IFacilityService
{
    Task<IReadOnlyList<CinemaDto>> GetCinemasAsync(CancellationToken cancellationToken);
    Task<OperationResult<CinemaDto>> CreateCinemaAsync(CreateCinemaRequest request, CancellationToken cancellationToken);
    Task<OperationResult> DeleteCinemaAsync(int cinemaId, CancellationToken cancellationToken);
    Task<OperationResult<IReadOnlyList<RoomDto>>> GetRoomsAsync(int cinemaId, CancellationToken cancellationToken);
    Task<IReadOnlyList<RoomDto>> GetAllRoomsAsync(CancellationToken cancellationToken);
    Task<OperationResult<RoomLayoutDto>> CreateRoomAsync(CreateRoomRequest request, CancellationToken cancellationToken);
    Task<OperationResult<RoomLayoutDto>> GetRoomLayoutAsync(int roomId, CancellationToken cancellationToken);
    Task<OperationResult<SeatDto>> UpdateSeatStatusAsync(int seatId, UpdateSeatStatusRequest request, CancellationToken cancellationToken);
    Task<OperationResult> DeleteRoomAsync(int roomId, CancellationToken cancellationToken);
    Task<OperationResult<RoomDto>> UpdateRoomStatusAsync(int roomId, UpdateRoomStatusRequest request, CancellationToken cancellationToken);
    Task<OperationResult<SeatDto>> AddSeatAsync(int rowId, CancellationToken cancellationToken);
}
