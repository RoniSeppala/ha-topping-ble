"""The live level at the input, which exists only while somebody looks at it."""

import asyncio
from collections.abc import Callable

from .protocol import InputLevel

# The frequency in hertz at which each band was the loudest; see docs/protocol.md.
BAND_HZ = (
    *(39, 98, 146, 196, 245, 294, 342, 413, 488, 556),
    *(634, 701, 799, 986, 1244, 1459, 1651, 1827, 2022, 2271),
    *(2626, 3014, 3535, 4590, 5706, 7196, 9076, 11364, 14335, 17818),
)
# The device asks every 10 s whether to go on, and stops 30 s after the last answer.
NO_DATA_TIMEOUT = 30
type LevelEvent = dict[str, object]

WAITING: LevelEvent = {"state": "waiting", "reason": None}


def unavailable(reason: str) -> LevelEvent:
    """Return the event for a reason why there are no levels."""
    return {"state": "unavailable", "reason": reason}


class InputLevelHub:
    """Hand the levels of one device to every subscriber, and store nothing."""

    def __init__(
        self, obstacle: Callable[[], str | None], permitted: Callable[[], bool]
    ) -> None:
        # Why the device cannot send levels now, if it cannot.
        self._obstacle = obstacle
        # Whether the device may be answered.
        self._permitted = permitted
        self._subscribers: list[Callable[[LevelEvent], None]] = []
        self._event = WAITING
        self._timer: asyncio.TimerHandle | None = None

    @property
    def wanted(self) -> bool:
        """Whether anybody receives the levels."""
        return bool(self._subscribers)

    @property
    def answers(self) -> bool:
        """Whether the device is to be asked for more levels."""
        return self.wanted and self._obstacle() is None and self._permitted()

    def subscribe(self, send: Callable[[LevelEvent], None]) -> Callable[[], None]:
        """Send the present state at once, and then every change of it."""
        if not self._subscribers:
            self._start()
        self._subscribers.append(send)
        send(self._event)

        def unsubscribe() -> None:
            self._subscribers.remove(send)
            if not self._subscribers:
                self._cancel_timer()

        return unsubscribe

    def refresh(self) -> None:
        """Follow a change of the connection or of the device."""
        if not self._subscribers:
            return
        reason = self._obstacle()
        if reason is not None:
            self._cancel_timer()
            self._publish(unavailable(reason))
        elif self._event.get("reason") not in (None, "no_data"):
            self._start()
            self._publish(self._event, repeat=True)

    def receive(self, level: InputLevel) -> None:
        """Hand on one frame."""
        if not self._subscribers or self._obstacle() is not None:
            return
        self._restart_timer()
        self._publish(
            {
                "state": "running",
                "left": level.left,
                "right": level.right,
                "bands": list(level.bands),
                "frequencies": list(BAND_HZ),
            },
            repeat=True,
        )

    def _start(self) -> None:
        reason = self._obstacle()
        if reason is not None:
            self._event = unavailable(reason)
            return
        self._event = WAITING
        self._restart_timer()

    def _publish(self, event: LevelEvent, *, repeat: bool = False) -> None:
        if event == self._event and not repeat:
            return
        self._event = event
        for send in list(self._subscribers):
            send(event)

    def _restart_timer(self) -> None:
        self._cancel_timer()
        self._timer = asyncio.get_running_loop().call_later(
            NO_DATA_TIMEOUT, lambda: self._publish(unavailable("no_data"))
        )

    def _cancel_timer(self) -> None:
        if self._timer is not None:
            self._timer.cancel()
            self._timer = None
