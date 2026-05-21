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
            ICurrentUserService currentUserService)
        {
            _speechLogService = speechLogService;
            _currentUserService = currentUserService;
        }

        public IActionResult Index()
        {
            if (!_currentUserService.IsAuthenticated(HttpContext))
            {
                return RedirectToPage("/Index");
            }

            var logs = _speechLogService.GetAllLogs();

            return View(logs);
        }
    }
}
