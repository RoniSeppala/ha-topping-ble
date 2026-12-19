"""Smoke tests for the pinned Python environment and asynchronous testing."""

import asyncio
import sys

import pytest


def test_python_version() -> None:
    assert sys.implementation.name == "cpython"
    assert sys.version_info[:3] == (3, 14, 10)


def test_ci_windows_failure_probe() -> None:
    assert sys.platform != "win32"


@pytest.mark.asyncio
async def test_async_execution() -> None:
    event = asyncio.Event()
    asyncio.get_running_loop().call_soon(event.set)
    await asyncio.wait_for(event.wait(), timeout=1)
    assert event.is_set()
