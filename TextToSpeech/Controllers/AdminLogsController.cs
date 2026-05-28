using Microsoft.AspNetCore.Mvc;
using TextToSpeech.Services;

namespace TextToSpeech.Controllers
{
    public class AdminLogsController : Controller
    {
        private readonly ISpeechLogService _speechLogService;
        private readonly ICurrentUserService _currentUserService;

        public AdminLogsController(
            ISpeechLogService speechLogService,
            ICurrentUserService currentUserService
        )
        {
            _currentUserService = currentUserService;
            _speechLogService = speechLogService;
        }

        public IActionResult Index()
        {
            if (!_currentUserService.IsAuthenticated(HttpContext))
            {
                return RedirectToPage("/Index");
            }
            var log = _speechLogService.GetAllLogs();
            return View(log);
        }
    }
}
