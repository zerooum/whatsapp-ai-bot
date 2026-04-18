declare namespace NodeJS {
  interface ProcessEnv {
    NODE_ENV?: string;

    // WhatsApp
    ID_GROUP?: string;
    ID_GROUP_TEST?: string;

    // Riot / LoL
    API_KEY_LOL?: string;

    // LLM
    OPENAI_API_KEY?: string;
    LLM_OPENAI_MODEL?: string;
    LLM_TEMPERATURE?: string;
    LLM_MAX_TOKENS?: string;

    ANTHROPIC_API_KEY?: string;
    GOOGLE_API_KEY?: string;

    // ChromaDB
    CHROMA_HOST?: string;
    CHROMA_PORT?: string;

    // LangSmith / LangChain tracing
    LANGCHAIN_TRACING_V2?: string;
    LANGCHAIN_API_KEY?: string;
  }
}
