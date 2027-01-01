# Transfer lifecycle

## Sequence diagram

```mermaid
sequenceDiagram
    participant S as Screen
    participant A as Sign-in check
    participant T as Transfer endpoint
    participant D as Database transaction
    participant W as Tables

    S->>A: write your first step here
```

## Successful transfer, step by step

## Failure paths

### Insufficient funds

### An error partway through the transaction

### A response lost after the commit

### A page refresh while processing

## When each status can be seen from outside the database
