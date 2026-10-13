from __future__ import annotations

from typing import Any

import pytest

from kab.agents.generic_agent import GenericAgent
from kab.agents.observation import Observation
from kab.config import AgentConfig


def _image_urls(content: list[dict[str, Any]]) -> list[str]:
    return [
        item["image_url"]["url"]
        for item in content
        if item.get("type") == "image_url"
    ]


@pytest.mark.asyncio
async def test_sends_current_screenshot_on_every_step_without_task_image(monkeypatch) -> None:
    agent = GenericAgent(AgentConfig(model="test-model", base_url="http://model.test/v1"))
    captured: list[list[dict[str, Any]]] = []

    async def fake_chat(messages, headers):
        captured.append(messages)
        return '{"type":"stop","answer":"done"}', {}

    monkeypatch.setattr(agent, "_chat_completion", fake_chat)

    await agent.act(Observation(url="http://site/1", screenshot=b"first"), "test task")
    await agent.act(Observation(url="http://site/2", screenshot=b"second"), "test task")

    first_urls = _image_urls(captured[0][-1]["content"])
    second_urls = _image_urls(captured[1][-1]["content"])
    assert len(first_urls) == 1
    assert len(second_urls) == 1
    assert first_urls[0] != second_urls[0]


@pytest.mark.asyncio
async def test_repeats_task_reference_image_with_each_current_screenshot(monkeypatch) -> None:
    agent = GenericAgent(AgentConfig(model="test-model", base_url="http://model.test/v1"))
    captured: list[list[dict[str, Any]]] = []

    async def fake_chat(messages, headers):
        captured.append(messages)
        return '{"type":"stop","answer":"done"}', {}

    monkeypatch.setattr(agent, "_chat_completion", fake_chat)
    reference = b"\xff\xd8\xffreference"

    for step in (b"screen-1", b"screen-2"):
        await agent.act(
            Observation(url="http://site", screenshot=step),
            "image task",
            task_image=reference,
        )

    for messages in captured:
        urls = _image_urls(messages[-1]["content"])
        assert len(urls) == 2
        assert urls[1].startswith("data:image/jpeg;base64,")


@pytest.mark.asyncio
async def test_merges_model_specific_extra_body(monkeypatch) -> None:
    captured_payload: dict[str, Any] = {}

    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {
                "choices": [{"message": {"content": "ok"}}],
                "usage": {"total_tokens": 1},
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb) -> None:
            return None

        async def post(self, url, json, headers):
            captured_payload.update(json)
            return FakeResponse()

    monkeypatch.setattr(
        "kab.agents.generic_agent.httpx.AsyncClient",
        lambda timeout: FakeClient(),
    )
    agent = GenericAgent(
        AgentConfig(
            model="test-model",
            base_url="http://model.test/v1",
            extra_body={"chat_template_kwargs": {"thinking": False}},
        )
    )

    response, usage = await agent._chat_completion(
        [{"role": "user", "content": "hello"}],
        {"Content-Type": "application/json"},
    )

    assert response == "ok"
    assert usage == {"total_tokens": 1}
    assert captured_payload["chat_template_kwargs"] == {"thinking": False}
