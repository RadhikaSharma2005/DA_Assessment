# AI Usage

## Overview

I used AI tools during development as a coding assistant and reviewer, primarily to speed up implementation, explore approaches, debug issues, and improve code quality.

I treated AI-generated code as a starting point rather than something to copy blindly. I reviewed, tested, modified, and in some cases completely discarded generated solutions when they did not fit the application's architecture or requirements.

## Tools Used

### CLAUDE

I used CLAUDE throughout the project for:

* Discussing the application architecture and breaking the requirements into smaller tasks.
* Exploring API, database, and frontend implementation approaches.
* Debugging React, TypeScript, FastAPI, PostgreSQL, and API integration issues.
* Reviewing component structure and suggesting improvements to reusable UI components.
* Thinking through edge cases in the rewards redemption flow.
* Reviewing SQL/schema decisions and API validation logic.
* Getting suggestions for responsive UI and table interactions.

### AI-assisted coding

I also used AI assistance while writing and refining parts of the codebase. Generated code was always reviewed and adapted to the project's existing structure before being kept.

## Examples of AI Output I Changed or Discarded

### 1. Client-side transaction filtering

One early approach suggested by AI was to load the complete transaction dataset into the frontend and perform filtering, searching, sorting, and pagination in React.

I did not keep this approach as the final architecture because the requirements explicitly mention server-side filtering/pagination as a stronger implementation and because keeping all transaction operations in the browser becomes less scalable as the dataset grows.

I instead structured the API so that filtering, searching, sorting, and pagination can be handled by the backend and PostgreSQL. This also keeps the frontend focused on presentation and interaction.

### 2. Rewards redemption and balance handling

AI initially suggested a relatively simple redemption flow where the frontend could update the displayed coin balance immediately after the user clicked redeem.

I changed this because the balance is an important piece of server-owned state. A failed redemption must not leave the UI showing an incorrect balance.

The final implementation treats the backend as the source of truth. The redemption endpoint validates that:

* The reward exists.
* The user has enough coins.
* The redemption is valid before changing the balance.

The frontend updates its state based on the API response and handles failed requests without permanently changing the displayed balance.

### 3. Database/schema suggestions

Some generated database suggestions leaned toward storing the imported transaction JSON with minimal structure.

I discarded that approach because the assignment explicitly required an actual PostgreSQL schema rather than storing the dataset as a single JSON column.

I instead modelled transaction fields as database columns so that PostgreSQL can efficiently query values such as merchant, category, amount, payment status, and transaction date.

## How I Used AI Responsibly

AI was used to accelerate development, but I did not treat generated code as authoritative.

For generated code, I generally followed this process:

1. Understand the suggested approach.
2. Check whether it fits the assignment requirements.
3. Adapt it to the project's architecture and coding style.
4. Run the application and test the behaviour.
5. Debug or rewrite the implementation when necessary.
6. Keep only code that I can explain and maintain myself.

The final implementation decisions are my own, and I am comfortable explaining the architecture, API behaviour, database schema, frontend components, and trade-offs during a code walkthrough.
