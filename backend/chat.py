import os
from dotenv import load_dotenv
# pyrefly: ignore[missing-import]
from langchain_classic.agents import initialize_agent, AgentType
# pyrefly: ignore[missing-import]
from langchain_google_genai import (
    ChatGoogleGenerativeAI,
    GoogleGenerativeAIEmbeddings
)
# pyrefly: ignore[missing-import]
from langchain_community.document_loaders import PyPDFLoader
# pyrefly: ignore[missing-import]
from langchain_community.vectorstores import FAISS
# pyrefly: ignore[missing-import]
from langchain_text_splitters import RecursiveCharacterTextSplitter
# pyrefly: ignore[missing-import]
from langchain_classic.chains import ConversationalRetrievalChain
# pyrefly: ignore[missing-import]
from langchain_classic.memory import ConversationBufferMemory
# pyrefly: ignore[missing-import]
from langchain_core.tools import StructuredTool

load_dotenv()


# ============================================================
# 1. LOAD GEMINI MODEL
# ============================================================

gemini_key = os.getenv("GEMINI_API_KEY")

gemini_llm = ChatGoogleGenerativeAI(
    model="gemini-3.5-flash-lite",
    temperature=0
)


# ============================================================
# 2. LOAD PDF
# ============================================================

pdf_file = PyPDFLoader("resume.pdf")

pdf_loader = pdf_file.load()


# ============================================================
# 3. SPLIT DOCUMENTS
# ============================================================

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200
)

documents = text_splitter.split_documents(pdf_loader)


# ============================================================
# 4. LOAD EMBEDDING MODEL
# ============================================================

gemini_embeddings = GoogleGenerativeAIEmbeddings(
    model="gemini-embedding-2",
    api_key=gemini_key
)


# ============================================================
# 5. CREATE VECTOR DATABASE
# ============================================================

vectorstore_faiss = FAISS.from_documents(
    documents=documents,
    embedding=gemini_embeddings
)

retriever = vectorstore_faiss.as_retriever()


# ============================================================
# 6. CREATE RAG CHAIN
# ============================================================

rag_chain = ConversationalRetrievalChain.from_llm(
    llm=gemini_llm,
    retriever=retriever,
    return_source_documents=False
)


# ============================================================
# 7. CREATE CONVERSATION MEMORY
# ============================================================

memory = ConversationBufferMemory(
    memory_key="chat_history",
    return_messages=True
)


# ============================================================
# 8. CREATE RAG TOOL FUNCTION
# ============================================================

def rag_tool_memory_fn(question: str):

    result = rag_chain.invoke({
        "question": question,
        "chat_history": memory.chat_memory.messages
    })

    return result["answer"]


# ============================================================
# 9. CREATE STRUCTURED TOOL
# ============================================================

rag_tool_memory = StructuredTool.from_function(
    name="RAG_Tool",
    description="""
    Use this tool to answer questions based on the resume.
    Return accurate information from the retrieved documents.
    Do not invent information.
    """,
    func=rag_tool_memory_fn
)


# ============================================================
# 10. CREATE AGENT
# ============================================================

agent = initialize_agent(
    tools=[rag_tool_memory],
    llm=gemini_llm,
    agent=AgentType.CONVERSATIONAL_REACT_DESCRIPTION,
    verbose=False,
    memory=memory,
    handle_parsing_errors=True
)

print("RAG Chatbot loaded successfully!")


# ============================================================
# 11. CHAT FUNCTION
# ============================================================

def chat(user_question: str):

    result = agent.invoke({
        "input": user_question
    })

    return result["output"]