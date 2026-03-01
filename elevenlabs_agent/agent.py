import json
import os

from google.adk.agents import LlmAgent
from google.adk.models.lite_llm import LiteLlm
from google.adk.tools.mcp_tool import mcp_tool as _mcp_tool_module
from google.adk.tools.mcp_tool.mcp_toolset import (
    MCPToolset,
    StdioConnectionParams,
    StdioServerParameters,
)
import google.adk.tools._gemini_schema_util as _gemini_schema_util

from elevenlabs_agent.prompt import ELEVENLABS_PROMPT
from config import ELEVENLABS_API_KEY


model = LiteLlm(
    model="openrouter/openai/gpt-4.1",
    api_key=os.getenv("OPENROUTER_API_KEY")
)


def create_elevenlabs_agent() -> LlmAgent:
    return LlmAgent(
        name="ElevenLabsTextToSpeechAgent",
        model=model,
        description="An agent that converts user text to speech audio files using the ElevenLabs Text-to-Speech API.",
        instruction=ELEVENLABS_PROMPT,
        tools=[
            MCPToolset(
                connection_params=StdioConnectionParams(
                    server_params=StdioServerParameters(
                        command="uvx",
                        args=['elevenlabs-mcp'],
                        env={"ELEVENLABS_API_KEY": ELEVENLABS_API_KEY}
                    ),
                    timeout=180,
                )
            )
        ],
    )

root_agent=create_elevenlabs_agent()