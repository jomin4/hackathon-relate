/**
 * The backend curriculum Engram starts with.
 * `requires` lists prerequisite concepts. Review credit flows along these edges.
 * Add a field of study by adding a region here; the brain model does not change.
 */

export type RegionSeed = { name: string; description: string };
export type ConceptSeed = { id: string; name: string; region: string; summary: string; requires: string[] };

export const REGIONS: RegionSeed[] = [
  { name: "Database", description: "Storing data, querying it, and keeping it correct" },
  { name: "Network", description: "How services talk to clients and to each other" },
  { name: "Concurrency", description: "Doing many things at once without corrupting state" },
  { name: "Architecture", description: "Splitting a system into parts that survive failure" },
];

const c = (id: string, name: string, region: string, summary: string, requires: string[] = []): ConceptSeed => ({
  id, name, region, summary, requires,
});

export const CONCEPTS: ConceptSeed[] = [
  // Database
  c("db-relational-model", "Relational model", "Database", "Data as tables of rows, linked by keys."),
  c("db-joins", "SQL joins", "Database", "Combining rows from tables on a matching condition.", ["db-relational-model"]),
  c("db-index", "Index", "Database", "A lookup structure that finds rows without scanning the table.", ["db-relational-model"]),
  c("db-btree", "B-tree", "Database", "The balanced tree most indexes use; lookups and range scans in logarithmic time.", ["db-index"]),
  c("db-query-plan", "Query plan", "Database", "The steps the database chose to run a query, shown by EXPLAIN.", ["db-index", "db-joins"]),
  c("db-n-plus-one", "N+1 query problem", "Database", "One query for a list, then one more query per item.", ["db-joins"]),
  c("db-transaction", "Transaction", "Database", "A group of statements that commits or rolls back as one unit.", ["db-relational-model"]),
  c("db-acid", "ACID", "Database", "Atomicity, consistency, isolation, durability: the guarantees of a transaction.", ["db-transaction"]),
  c("db-isolation-levels", "Isolation levels", "Database", "How much concurrent transactions may see of each other's changes.", ["db-acid"]),
  c("db-locking", "Row locking", "Database", "Blocking other writers of a row until the transaction ends.", ["db-transaction", "con-mutex"]),
  c("db-mvcc", "MVCC", "Database", "Readers see a snapshot version, so reads do not block writes.", ["db-isolation-levels"]),
  c("db-connection-pool", "Connection pool", "Database", "A fixed set of open connections shared by requests.", ["con-thread-pool"]),
  c("db-replication", "Replication", "Database", "Copying changes from a primary to replicas.", ["db-transaction"]),
  c("db-sharding", "Sharding", "Database", "Splitting data across databases by a key.", ["db-index", "db-replication"]),

  // Network
  c("net-tcp", "TCP", "Network", "A reliable, ordered byte stream between two hosts."),
  c("net-dns", "DNS", "Network", "Resolving a name to an address, with caching at each level."),
  c("net-http", "HTTP", "Network", "Request and response messages with a method, headers and a body.", ["net-tcp"]),
  c("net-status-codes", "HTTP status codes", "Network", "Three-digit result classes: success, redirect, client error, server error.", ["net-http"]),
  c("net-tls", "TLS", "Network", "Encrypting a connection and proving the server's identity.", ["net-tcp"]),
  c("net-https", "HTTPS", "Network", "HTTP carried over TLS.", ["net-http", "net-tls"]),
  c("net-rest", "REST", "Network", "Modelling an API as resources acted on by HTTP methods.", ["net-http", "net-status-codes"]),
  c("net-idempotency", "Idempotency", "Network", "Repeating a request has the same effect as sending it once.", ["net-rest"]),
  c("net-http-caching", "HTTP caching", "Network", "Reusing responses under Cache-Control and validators.", ["net-http"]),
  c("net-cdn", "CDN", "Network", "Serving cached responses from servers near the user.", ["net-http-caching", "net-dns"]),
  c("net-load-balancer", "Load balancer", "Network", "Spreading requests across servers and skipping unhealthy ones.", ["net-tcp", "net-http"]),
  c("net-rate-limiting", "Rate limiting", "Network", "Capping how many requests a client may send in a window.", ["net-http", "net-status-codes"]),
  c("net-websocket", "WebSocket", "Network", "A two-way connection upgraded from an HTTP request.", ["net-http"]),
  c("net-grpc", "gRPC", "Network", "Typed remote calls over HTTP/2 with a binary encoding.", ["net-http"]),

  // Concurrency
  c("con-thread", "Processes and threads", "Concurrency", "Units of execution; threads share memory, processes do not."),
  c("con-race-condition", "Race condition", "Concurrency", "A result that depends on the timing of unsynchronized access.", ["con-thread"]),
  c("con-mutex", "Mutex", "Concurrency", "A lock that lets one thread at a time into a critical section.", ["con-race-condition"]),
  c("con-semaphore", "Semaphore", "Concurrency", "A counter that lets up to N holders in at once.", ["con-mutex"]),
  c("con-deadlock", "Deadlock", "Concurrency", "Two holders each waiting for a lock the other holds.", ["con-mutex"]),
  c("con-cas", "Compare-and-swap", "Concurrency", "Updating a value only if it still equals what was read.", ["con-race-condition"]),
  c("con-optimistic-locking", "Optimistic locking", "Concurrency", "Checking a version on write instead of locking on read.", ["con-cas", "db-transaction"]),
  c("con-thread-pool", "Thread pool", "Concurrency", "Reusing a fixed set of worker threads for queued tasks.", ["con-thread"]),
  c("con-event-loop", "Event loop", "Concurrency", "One thread running callbacks as I/O events arrive.", ["con-thread"]),
  c("con-async-await", "Async/await", "Concurrency", "Writing non-blocking code that reads like sequential code.", ["con-event-loop"]),
  c("con-backpressure", "Backpressure", "Concurrency", "Slowing a producer when the consumer cannot keep up.", ["con-async-await"]),

  // Architecture
  c("arch-microservices", "Microservices", "Architecture", "Independently deployed services, each owning its data.", ["net-rest"]),
  c("arch-api-gateway", "API gateway", "Architecture", "One entry point that routes, authenticates and limits requests.", ["arch-microservices", "net-load-balancer", "net-rate-limiting"]),
  c("arch-caching", "Cache-aside", "Architecture", "Reading through a cache and filling it on a miss.", ["net-http-caching"]),
  c("arch-cache-invalidation", "Cache invalidation", "Architecture", "Deciding when cached data is no longer valid.", ["arch-caching"]),
  c("arch-message-queue", "Message queue", "Architecture", "Handing work to a broker so the producer does not wait.", ["con-backpressure"]),
  c("arch-pub-sub", "Publish/subscribe", "Architecture", "Delivering each event to every subscribed consumer.", ["arch-message-queue"]),
  c("arch-event-driven", "Event-driven architecture", "Architecture", "Services reacting to events instead of calling each other.", ["arch-pub-sub", "arch-microservices"]),
  c("arch-retry-backoff", "Retry with backoff", "Architecture", "Retrying failed calls with growing, jittered delays.", ["net-idempotency"]),
  c("arch-circuit-breaker", "Circuit breaker", "Architecture", "Stopping calls to a failing dependency for a while.", ["arch-microservices", "arch-retry-backoff"]),
  c("arch-cap", "CAP theorem", "Architecture", "Under a partition, a system keeps either consistency or availability.", ["db-replication"]),
  c("arch-eventual-consistency", "Eventual consistency", "Architecture", "Replicas converge once updates stop arriving.", ["arch-cap"]),
  c("arch-saga", "Saga", "Architecture", "A sequence of local transactions with compensating steps.", ["db-transaction", "arch-event-driven"]),
  c("arch-distributed-lock", "Distributed lock", "Architecture", "A lock shared by processes on different machines, with an expiry.", ["con-mutex", "arch-cap"]),
  c("arch-cqrs", "CQRS", "Architecture", "Separate models for writing and for reading.", ["arch-event-driven", "arch-eventual-consistency"]),
];
