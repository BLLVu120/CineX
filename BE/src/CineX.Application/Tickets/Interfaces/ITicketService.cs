using CineX.Application.Common;
using CineX.Application.Tickets.Dtos;

namespace CineX.Application.Tickets.Interfaces;

public interface ITicketService
{
    Task<OperationResult<TicketLookupDto>> LookupAsync(string ticketCode, CancellationToken cancellationToken);
    Task<OperationResult<TicketLookupDto>> CheckInAsync(string ticketCode, CancellationToken cancellationToken);
    Task<StaffTodayDto> GetTodayAsync(CancellationToken cancellationToken);
}
