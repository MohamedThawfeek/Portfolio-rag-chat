import os
from dotenv import load_dotenv

from langchain_classic.agents import initialize_agent, AgentType
from langchain_google_genai import (
    ChatGoogleGenerativeAI,
    GoogleGenerativeAIEmbeddings
)
from langchain_community.document_loaders import PyPDFLoader
from langchain_chroma import Chroma
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_classic.chains import RetrievalQA
from langchain_classic.memory import ConversationBufferMemory
from langchain_core.tools import Tool

load_dotenv()


# ============================================================
# 1. LOAD GEMINI MODEL
# ============================================================

gemini_key = os.getenv("GEMINI_API_KEY")

if not gemini_key:
    raise ValueError("GEMINI_API_KEY is missing")

gemini_llm = ChatGoogleGenerativeAI(
    model="gemini-3.5-flash-lite",
    temperature=0,
    api_key=gemini_key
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

vectorstore_chroma = Chroma.from_documents(
    documents=documents,
    embedding=gemini_embeddings,
    collection_name="gemini_chroma_db"
)

retriever = vectorstore_chroma.as_retriever()


# ============================================================
# 6. CREATE RAG CHAIN
# ============================================================


qa_chain = RetrievalQA.from_chain_type(
    llm=gemini_llm,
    retriever=retriever,
)


# ============================================================
# 7. CREATE CONVERSATION MEMORY
# ============================================================

memory = ConversationBufferMemory(
    memory_key="chat_history",
    return_messages=True
)


# ============================================================
# 8. CREATE TOOL FUNCTION
# ============================================================

def qa_tool_fn(question: str):

    result = qa_chain.invoke({
        "query": question
    })

    return result["result"]


# ============================================================
# 9. CREATE TOOL
# ============================================================

qa_tool = Tool(
    name="LangchainRetriever",
    func=qa_tool_fn,
     description="""
    Use this tool for every user question.

    - Answer in a friendly, natural, and professional tone.
    - Answer strictly based on the retrieved documents.
    - Provide clear and easy-to-understand responses.
    - Never use general knowledge or external information.
    - Never assume, invent, or hallucinate information.
    - If the question is unrelated to the retrieved documents
      or the answer is unavailable, respond exactly:
      "Sorry, I don't know."
    - Do not provide additional explanations, suggestions,
      or alternative answers when information is unavailable.
    """,
    return_direct=True
)


# ============================================================
# 10. CREATE AGENT
# ============================================================

agent = initialize_agent(
    tools=[qa_tool],
    llm=gemini_llm,
    agent=AgentType.CONVERSATIONAL_REACT_DESCRIPTION,
    verbose=True,
    memory=memory,
    handle_parsing_errors=True,
    max_iterations=3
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