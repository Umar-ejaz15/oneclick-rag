# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: web developers (React, Next.js, plain HTML sites) who want to add an assistant to an app or website that answers from that site's own content. They read docs, copy an install snippet, try the playground and tune the look. Secondary: the final year project committee at the authors' university, who evaluate the research idea and the strategy comparison.

## Product Purpose
One Click Smart RAG Framework: an importable chat component (`@oneclick-rag/react`, plus a script tag) and a self-hosted dashboard. Developers connect knowledge (files, websites, JSON APIs, Postgres, MySQL, MongoDB), and the assistant answers questions from it with a citation for every answer. Success: a developer goes from install to a working, styled, cited assistant on their own site in minutes.

## Positioning
Not plain vector RAG. A Smart router picks a retrieval strategy per question: full context when everything fits the model, vectorless tree reasoning over each document's table of contents (PageIndex / STAIR style) when it doesn't, hybrid vector and keyword search as the fallback. Every answer names the strategy used and why, and shows the exact highlighted passage it came from. Playground can compare all strategies side by side.

## Operating Context
Runs locally or self-hosted (Next.js, embedded Postgres via PGlite with pgvector). Works with any OpenAI-compatible model (Gemini, Groq, OpenAI, OpenRouter, Ollama) or with none (quoted answers). Developers customize the widget at five levels: theme, tokens, classes, component replacement, headless hook.

## Capabilities and Constraints
Knowledge sources with scheduled auto re-sync of changed documents only; secret-key sync endpoint; visitor uploads scoped to one conversation; allowed-domain lock; rate limiting; conversations and analytics; six widget themes. Final year project, not a commercial service: no pricing, no customers, no hosted cloud.

## Brand Commitments
Name: OneClick RAG (formal: One Click Smart RAG Framework). Team: Umer Ejaz, Swera Ghaffar, Fatima Farooq. The user rejected the previous blue look as too common: no blue as the brand colour. Must avoid AI-slop design (Impeccable rules).

## Evidence on Hand
Working product, live demo assistant trained on the framework's own guide, demo client site (Brewline Coffee, synthetic). No testimonials, usage numbers, benchmarks or press: do not invent any.

## Product Principles
Show the source. Explain the choice. Install once, restyle forever.
