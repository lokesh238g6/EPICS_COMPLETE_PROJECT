graph TD
    subgraph "User's Browser"
        User[👨‍💻 User] --> WebApp
    end

    subgraph "Frontend (React SPA)"
        direction LR
        WebApp[🌐 Web Application UI<br>(Dashboard, Upload Pages)] --> ApiServices
        ApiServices[⚙️ API Services<br>(api.js)]
    end

    subgraph "Backend (Django REST API)"
        direction TB
        APIGateway[🚪 API Gateway / URL Router<br>(eco_api/urls.py)]

        subgraph "Django Apps"
            direction TB
            AuthApp[🔐 users<br>(JWT Authentication)]
            InvoiceApp[🧾 invoices<br>(Handles Invoice Uploads)]
            RecommendationsApp[💡 recommendations<br>(Handles PDF Analysis)]
        end

        subgraph "Core Processing Logic"
            direction TB
            InvoiceProcessor[🤖 NLP Module<br>(nlp_module/invoice_processor.py)]
            PDFAnalyzer[📄 PDF Analyzer<br>(recommendations/pdf_analyzer.py)]
        end

        subgraph "Data & Libraries"
            direction TB
            Database[(🗄️ SQLite DB<br>db.sqlite3)]
            NLPLibs[📚 NLP Libraries<br>(spaCy, Transformers)]
            PDFLib[📄 PDF Library<br>(PyPDF2)]
        end
    end

    %% --- Connections ---
    ApiServices -- "HTTP REST API Calls" --> APIGateway

    APIGateway --> AuthApp
    APIGateway --> InvoiceApp
    APIGateway --> RecommendationsApp

    InvoiceApp --> InvoiceProcessor
    RecommendationsApp --> PDFAnalyzer

    InvoiceProcessor --> NLPLibs
    InvoiceProcessor --> PDFLib
    PDFAnalyzer --> PDFLib

    AuthApp --> Database
    InvoiceApp --> Database
    RecommendationsApp --> Database