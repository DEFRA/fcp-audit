![Build](https://github.com/defra/fcp-audit/actions/workflows/publish.yml/badge.svg)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_fcp-audit&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=DEFRA_fcp-audit)
[![Bugs](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_fcp-audit&metric=bugs)](https://sonarcloud.io/summary/new_code?id=DEFRA_fcp-audit)
[![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_fcp-audit&metric=code_smells)](https://sonarcloud.io/summary/new_code?id=DEFRA_fcp-audit)
[![Duplicated Lines (%)](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_fcp-audit&metric=duplicated_lines_density)](https://sonarcloud.io/summary/new_code?id=DEFRA_fcp-audit)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_fcp-audit&metric=coverage)](https://sonarcloud.io/summary/new_code?id=DEFRA_fcp-audit)
[![Dependabot](https://img.shields.io/badge/dependabot-enabled-025E8C?logo=dependabot)](https://github.com/DEFRA/fcp-audit/blob/main/.github/dependabot.yml)

# FCP Audit service

The FCP Audit service is a common component to support auditing across the Farming and Countryside Programme (FCP) ecosystem.

FCP Audit subscribes to events across the FCP ecosystem via an AWS SQS queue. These events are persisted for later analysis and also sent to the Security Event and Incident Management (SIEM) system for security monitoring.

## Requirements

### Docker

This application is intended to be run in a Docker container to ensure consistency across environments.

Docker can be installed from [Docker's official website](https://docs.docker.com/get-docker/).

> The test suite includes integration tests which are dependent on a MongoDB container so cannot be run without Docker.

## Local development

### Setup

Install application dependencies:

```bash
npm install
```

### Development

To run the application in `development` mode run:

```bash
npm run docker:dev
```

### Code quality checks

After installing the development dependencies, run `npm run check` locally before opening a pull
request. CI runs the same code quality checks.

Run `npm run docker:test` separately to execute the Docker-based test suite.

### Testing

Tests **must** be run using Docker as configuration is applied via Docker Compose:

```bash
npm run docker:test
```

Tests can also be run in watch mode to support Test Driven Development (TDD):

```bash
npm run docker:test:watch
```

> Do not run `npm test` directly — environment configuration is only set correctly when running via Docker.

#### Outbound Proxy Tests

In CDP all outbound traffic must go through a Squid proxy. The service uses Node.js native proxy support
(`NODE_USE_ENV_PROXY`), which only applies to the global HTTP agents. `@hapi/jwt` fetches the Entra JWKS keys using
`@hapi/wreck`, which creates its own agents, so `setupProxy()` points Wreck at the global agents.

`compose.proxy.yml` extends the test setup with a Squid proxy (configured by `test/proxy/squid.conf`). The service,
MongoDB and Floci sit on an internal network with no route out, so any request that bypasses the proxy fails rather
than silently succeeding.

The service fetches the JWKS keys on startup (`@hapi/jwt` cache warmup) and exits if startup fails.
`npm run docker:test:proxy` starts the service and waits for its `/health` healthcheck, so it passes only if the JWKS
lookup succeeded through the proxy. On failure the service logs are printed, and the stack is torn down either way.

```bash
# Requires internet access to login.microsoftonline.com
npm run docker:test:proxy
```

## REST API

The service exposes the following endpoints at `http://localhost:3004`:

| Method | Endpoint                 | Auth Required | Description                                |
| ------ | ------------------------ | ------------- | ------------------------------------------ |
| `GET`  | `/health`                | No            | Service health check                       |
| `GET`  | `/documentation`         | No            | Swagger UI (development only)              |
| `GET`  | `/api/v1/audit`          | Yes           | List audit events (paginated)              |
| `GET`  | `/api/v1/audit/summary`  | Yes           | Summary of events by application/component |
| `GET`  | `/api/v1/audit/search`   | Yes           | Search audit events by conditions          |
| `GET`  | `/api/v1/audit/download` | Yes           | Download list of audit events              |

All authenticated endpoints require a valid JWT Bearer token from Microsoft Entra ID with the appropriate security group membership.

Callers may optionally pass an `x-audit-user-id` header containing the calling user's Microsoft Entra ID (AAD) object ID. When present, this value is recorded as the user against the API audit event generated for the request; if omitted, the request is still audited but without an associated user.

For full schema details see [`docs/openapi.yml`](docs/openapi.yml).

## Environment Variables

The FCP Audit service can be configured using the following environment variables:

> Note: Default valid values are already applied for local development and testing through Docker Compose.

### Core Service

| Variable          | Description                                               | Default   | Required |
| ----------------- | --------------------------------------------------------- | --------- | -------- |
| `NODE_ENV`        | Runtime environment (`development`, `test`, `production`) | -         | No       |
| `HOST`            | IP address to bind the service                            | `0.0.0.0` | No       |
| `PORT`            | Port number to bind the service                           | `3004`    | No       |
| `SERVICE_VERSION` | Service version (injected in CDP environments)            | `null`    | No       |
| `ENVIRONMENT`     | CDP environment name                                      | `local`   | No       |

### AWS

| Variable                               | Description                                    | Default     | Required |
| -------------------------------------- | ---------------------------------------------- | ----------- | -------- |
| `AWS_REGION`                           | AWS region for services                        | `eu-west-2` | No       |
| `AWS_ENDPOINT_URL`                     | AWS endpoint URL (for Floci)                   | `null`      | No       |
| `AWS_ACCESS_KEY_ID`                    | AWS access key ID                              | `null`      | No       |
| `AWS_SECRET_ACCESS_KEY`                | AWS secret access key                          | `null`      | No       |
| `AWS_SQS_QUEUE_URL`                    | SQS queue URL for event consumption            | `null`      | Yes      |
| `AUDIT_INTERNAL_PUBLISH_SNS_TOPIC_ARN` | SNS topic ARN used to publish API audit events | `null`      | Yes      |

### MongoDB

| Variable                            | Description                                                        | Default                      | Required |
| ----------------------------------- | ------------------------------------------------------------------ | ---------------------------- | -------- |
| `MONGO_URI`                         | MongoDB connection URI                                             | `mongodb://127.0.0.1:27017/` | No       |
| `MONGO_DATABASE`                    | MongoDB database name                                              | `fcp-audit`                  | No       |
| `MONGO_RETRY_WRITES`                | Enable MongoDB write retries                                       | `null`                       | No       |
| `MONGO_READ_PREFERENCE`             | MongoDB read preference                                            | `null`                       | No       |
| `MONGO_SERVER_SELECTION_TIMEOUT_MS` | Maximum time in milliseconds to select a suitable MongoDB server   | `10000`                      | No       |
| `MONGO_CONNECT_TIMEOUT_MS`          | Maximum time in milliseconds to establish a MongoDB TCP connection | `10000`                      | No       |

### Logging

| Variable      | Description                              | Default                           | Required |
| ------------- | ---------------------------------------- | --------------------------------- | -------- |
| `LOG_ENABLED` | Enable/disable logging                   | `true` (false in test)            | No       |
| `LOG_LEVEL`   | Logging level                            | `info`                            | No       |
| `LOG_FORMAT`  | Log output format (`ecs`, `pino-pretty`) | `ecs` (prod), `pino-pretty` (dev) | No       |

### Security and Performance

| Variable                | Description                                                                                                         | Default                      | Required                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------ |
| `NODE_USE_ENV_PROXY`    | Enable Node.js native proxy support for `HTTP_PROXY`/`HTTPS_PROXY`/`NO_PROXY`, must be `1` (set via cdp-app-config) | unset                        | Yes, in CDP environments |
| `HTTPS_PROXY`           | Outbound proxy URL for HTTPS requests (set via cdp-app-config)                                                      | unset                        | Yes, in CDP environments |
| `NO_PROXY`              | Hosts that bypass the outbound proxy, e.g. SQS (set via cdp-app-config)                                             | unset                        | Yes, in CDP environments |
| `ENABLE_SECURE_CONTEXT` | Enable secure context                                                                                               | `true` (prod), `false` (dev) | No                       |
| `ENABLE_METRICS`        | Enable metrics reporting                                                                                            | `true` (prod), `false` (dev) | No                       |
| `TRACING_HEADER`        | CDP tracing header name                                                                                             | `x-cdp-request-id`           | No                       |
| `DATA_GLOBAL_TTL`       | Global TTL for data in seconds                                                                                      | `null`                       | No                       |

### Authentication

| Variable                 | Description                                | Default | Required        |
| ------------------------ | ------------------------------------------ | ------- | --------------- |
| `AUTH_ENABLED`           | Enable authentication                      | `true`  | No              |
| `AUTH_TENANT_ID`         | Microsoft Entra ID tenant ID               | `null`  | If Auth Enabled |
| `AUTH_ALLOWED_GROUP_IDS` | Comma-separated allowed security group IDs | `null`  | If Auth Enabled |

### Startup Health Checks

Before starting the server, fcp-audit verifies access to MongoDB, the configured SQS queue and the SNS topic used for publishing API audit events. If any check fails, the service logs the failure and exits with code 1. SQS polling only begins once all checks have succeeded. These checks verify resource accessibility at startup and do not replace ongoing dependency monitoring.

## Using Audit in Your Docker Compose

To integrate the fcp-audit service into your own project's Docker Compose setup, you need to include the service along with its required dependencies: MongoDB and Floci.

### Dependencies

The fcp-audit service requires:

1. **MongoDB with replica set** - Required for MongoDB sessions to work properly
2. **Floci** - Provides SQS and SNS services for local development
3. **Floci initialization sidecar** - Sets up the required SQS queues and SNS topics

### Minimum Setup

Add this to your `docker-compose.yml`:

```yaml
services:
  # Your existing services...

  fcp-audit:
    image: defradigital/fcp-audit:latest # Or specific version tag
    depends_on:
      mongodb:
        condition: service_healthy
      floci-init:
        condition: service_completed_successfully
    environment:
      MONGO_URI: mongodb://mongodb:27017
      AWS_REGION: eu-west-2
      AWS_ACCESS_KEY_ID: test
      AWS_SECRET_ACCESS_KEY: test
      AWS_SQS_QUEUE_URL: http://floci:4566/000000000000/fcp_audit
      AUDIT_INTERNAL_PUBLISH_SNS_TOPIC_ARN: arn:aws:sns:eu-west-2:000000000000:fcp_audit_publisher_stub
      AWS_ENDPOINT_URL: http://floci:4566
    ports:
      - '3004:3004'
    networks:
      - fcp-network

  mongodb:
    image: mongo:7.0.24
    command: --replSet rs0 --bind_ip_all --port 27017
    healthcheck:
      test: test $$(mongosh --port 27017 --quiet --eval "try {rs.initiate({_id:'rs0',members:[{_id:0,host:\"mongodb:27017\"}]})} catch(e) {rs.status().ok}") -eq 1
      interval: 10s
      start_period: 10s
    ports:
      - '27017:27017'
    volumes:
      - mongodb-data:/data
    networks:
      - fcp-network

  floci:
    image: hectorvent/floci:latest
    environment:
      FLOCI_HOSTNAME: floci
      FLOCI_DEFAULT_REGION: eu-west-2
      AWS_ACCESS_KEY_ID: test
      AWS_SECRET_ACCESS_KEY: test
    ports:
      - '4566:4566'
    volumes:
      - floci-data:/app/data
    networks:
      - fcp-network

  floci-init:
    image: amazon/aws-cli
    entrypoint: sh
    command: /init/init.sh
    restart: 'no'
    depends_on:
      floci:
        condition: service_started
    environment:
      AWS_ENDPOINT_URL: http://floci:4566
      AWS_REGION: eu-west-2
      AWS_ACCESS_KEY_ID: test
      AWS_SECRET_ACCESS_KEY: test
    volumes:
      - ./path/to/fcp-audit/floci/init.sh:/init/init.sh
    networks:
      - fcp-network

networks:
  fcp-network:
    driver: bridge

volumes:
  mongodb-data:
  floci-data:
```

### Floci Initialization Script

Copy or reference the Floci setup script from the fcp-audit repository at [`floci/init.sh`](floci/init.sh). This script creates the required SQS queues, dead letter queues, SNS topics, and subscriptions needed for the service to function properly.

### Accessing the Service

Once running, the fcp-audit service will be available at:

- **API**: `http://localhost:3004`
- **Health Check**: `http://localhost:3004/health`

The service will automatically start consuming events from the SQS queue and storing them in MongoDB.

## Sending test events

A script is provided to manually send test audit events to the local SQS queue. This is useful for populating data during development.

> **Prerequisite:** The service must be running locally via `npm run docker:dev` before sending events.

### Usage

```bash
node scripts/send-test-event.js [options]
```

### Options

| Flag           | Description                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _(none)_       | Send a single event containing both `audit` and `security` objects                                                                                                    |
| `--audit`      | Send an event with an `audit` object only                                                                                                                             |
| `--security`   | Send an event with a `security` object only                                                                                                                           |
| `--rand`       | Send a randomly generated event. Randomises the payload combination (audit-only, security-only, or both), field values, application/component, entities, and accounts |
| `--events <n>` | Send `n` events (default: `1`). Each event is independently generated when combined with `--rand`                                                                     |

### Examples

```bash
# Send one event with both audit and security objects
node scripts/send-test-event.js

# Send one audit-only event
node scripts/send-test-event.js --audit

# Send one security-only event
node scripts/send-test-event.js --security

# Send 10 randomly varied events
node scripts/send-test-event.js --rand --events 10

# Send 50 audit-only events with fixed values
node scripts/send-test-event.js --audit --events 50
```

### Notes

- Events with a `security` object are forwarded to SOC but **not** persisted in MongoDB. Only events containing an `audit` object are stored.
- When using `--rand`, the script randomly selects from all three valid applications (`Single Front Door`, `Data Access Layer`, `Grants Platform`) and their corresponding components.

## Accessing the Dead-Letter Queue

Any events that the service can’t process will go through the standard SQS retry processing (three attempts in
total) before being delivered to a dead-letter queue. This dead-letter queue can be accessed in non-production
environments via the CDP terminal as follows:

```shell
QUEUE_URL=$(aws sqs get-queue-url --queue-name fcp_audit-deadletter --query QueueUrl --output text)
aws sqs receive-message \
  --queue-url "$QUEUE_URL" \
  --max-number-of-messages 10 \
  --wait-time-seconds 2
```

You can delete individual messages from the dead-letter queue using the receipt handle returned by the
`receive-message` command above:

```shell
QUEUE_URL=$(aws sqs get-queue-url --queue-name fcp_audit-deadletter --query QueueUrl --output text)
aws sqs delete-message \
  --queue-url "$QUEUE_URL" \
  --receipt-handle "<ReceiptHandle>"
```

If messages ended up on the dead-letter queue because of a transient issue, such as an outage, you can redrive
them all back onto the main audit queue as follows:

```shell
aws sqs start-message-move-task \
  --source-arn arn:aws:sqs:<region>:<account-id>:fcp_audit-deadletter \
  --max-number-of-messages-per-second 5
```

## CDP

The Core Delivery Platforms' (CDP) streamlined Elastic Common Schema (ECS) enforces a paired down set of keys when searching in OpenSearch (see https://portal.cdp-int.defra.cloud/documentation/how-to/logging.md). These keys don't provide a perfect mapping to the keys we log. The table below shows which event fields map to which ECS key.

| Event field   | ECS key        |
| ------------- | -------------- |
| correlationid | trace.id       |
| datetime      | event/created  |
| environment   | event/category |
| application   | tenant/id      |
| component     | tenant/message |

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
