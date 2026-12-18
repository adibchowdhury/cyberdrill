# Module 28: Messaging, Queues and Event-Driven Design

When one service calls another directly and waits, a slow or restarting service breaks every caller. Messaging puts a durable buffer between them. This module covers why services are decoupled, the queue services in Azure and AWS, publish/subscribe with topics, events, and what happens when a message cannot be processed.

## Lesson 1: Why decouple services

A web front end that calls an order processor directly depends on it being up and fast at that exact moment. If the processor restarts during a deployment, the call fails and the order is lost.

### Key ideas
- **Tight coupling** means the sender needs the receiver to be available now. A failure, a slow response or a restart on the receiver becomes a failure for the sender.
- **Decoupling** puts a **message** in a durable store between them. The sender writes the message and carries on. The receiver reads it when it is ready.
- A message is a small piece of data, such as an order number and its items, with some properties. It is not a file transfer: keep messages small and store large data in object storage, then pass a reference.
- A queue **absorbs bursts**. If 5,000 orders arrive in a minute and the processor handles 100, the queue holds the rest. This is called **load levelling**.
- Decoupled parts can be **scaled, deployed and failed independently**. You can add processors without changing the front end.
- The cost is complexity. Processing is now **asynchronous**: the front end cannot tell the customer the order is finished, only that it was accepted. Messages can arrive late, twice, or out of order, so processors must cope.
- Both providers sell this as a managed service, so you do not run broker servers. The managed service replicates messages for durability.

### In practice
- Draw the path of one request and mark every place a restart or an error would lose data. A direct call that is not retried is a loss point.
- Ask which steps the customer must wait for (taking payment) and which they do not (sending the confirmation email). Only the second kind belongs behind a queue.
- Check the cost model of the service you pick: queue services typically bill per operation and per amount of data, so check the current Azure and AWS pricing pages.

### Common mistakes
- Using a queue for a step the user must see finished, then showing a success page that is not true yet.
- Putting large payloads in messages and hitting the service's size limit.
- Assuming a message is processed exactly once. Plan for at least once.

### Key terms
- **Message:** a small unit of data passed from a sender to a receiver.
- **Asynchronous:** the sender does not wait for the work to finish.
- **Load levelling:** using a queue to smooth bursts so the receiver works at a steady rate.
- **Decoupling:** reducing how much one part depends on another being available.

## Lesson 2: Queues: Storage queues, Service Bus and SQS

A queue holds messages until a consumer takes them. Each message is handled by one consumer.

### Key ideas
- **Azure Queue Storage** is a simple queue inside a storage account (Module 40). It is cheap and scales to very large queues, but has few features: no guaranteed ordering and no built-in dead-letter queue.
- **Azure Service Bus** is an enterprise message broker. Its queues add ordering with sessions, duplicate detection, scheduled delivery, transactions and a built-in dead-letter queue. It has Basic, Standard and Premium tiers, and topics need Standard or above.
- **Amazon SQS** is the AWS queue service. A **standard queue** has very high throughput and at-least-once delivery with best-effort ordering. A **FIFO queue** keeps order within a message group and offers exactly-once processing within a deduplication window, at a lower throughput.
- When a consumer reads a message, it is not deleted. It becomes invisible for a period (the **visibility timeout** in SQS, the **visibility timeout** in Queue Storage, a **lock** in Service Bus). If the consumer finishes, it deletes or completes the message. If it crashes, the message reappears and another consumer takes it. This is how a restart no longer loses orders.
- Because a message can reappear after a timeout, it can be delivered more than once. Consumers should be **idempotent**: handling the same order twice must give the same result as handling it once.
- Choose Queue Storage for simple, cheap, high-volume buffering. Choose Service Bus when you need ordering, dead-lettering, duplicate detection or topics. On AWS, SQS covers both cases.

### In practice
- Create a storage queue and add a message with the Azure CLI:

```bash
az storage queue create --name orders --account-name stcontosoorders --auth-mode login
az storage message put --queue-name orders --content "order-1001" --account-name stcontosoorders --auth-mode login
az storage message peek --queue-name orders --account-name stcontosoorders --auth-mode login
```

- Create a Service Bus namespace and queue:

```bash
az servicebus namespace create --name sb-contoso-orders --resource-group rg-orders --location westeurope --sku Standard
az servicebus queue create --name orders --namespace-name sb-contoso-orders --resource-group rg-orders
```

- Create an SQS queue and send and receive a message with the AWS CLI:

```bash
aws sqs create-queue --queue-name orders
aws sqs send-message --queue-url <queue-url> --message-body "order-1001"
aws sqs receive-message --queue-url <queue-url> --wait-time-seconds 10
```

- Give the front end only permission to send and the processor only permission to receive, using roles and managed identities (Module 14).

### Common mistakes
- Setting the visibility timeout shorter than the processing time, so a slow message is handed to a second consumer while the first is still working.
- Never deleting messages after processing, so they come back and are processed again.
- Choosing a FIFO queue when order does not matter and then hitting its lower throughput.
- Giving every service full access to the namespace instead of one send or receive role.

### Key terms
- **Queue:** a store where each message is delivered to one consumer.
- **Visibility timeout:** the time a received message is hidden from other consumers.
- **Idempotent:** safe to run more than once with the same result.
- **FIFO:** first in, first out ordering.

## Lesson 3: Topics and publish/subscribe

A queue delivers each message to one consumer. When several systems each need a copy of the same message, you use a topic.

### Key ideas
- In **publish/subscribe**, a **publisher** sends a message to a **topic**. Each **subscriber** gets its own copy. The publisher does not know who the subscribers are.
- **Service Bus topics** have **subscriptions**. Each subscription behaves like its own queue, so a slow subscriber does not hold up the others. A subscription can have **filters** so it only receives messages with certain properties.
- **Amazon SNS** is the AWS topic service. Subscribers can be SQS queues, Lambda functions, HTTPS endpoints, email or SMS. SNS pushes messages out and does not store them for a late subscriber.
- **Fan-out** combines a topic with a queue for each consumer: publish one order message, and the billing, shipping and email systems each read from their own queue. A failure in one queue does not affect the others.
- Adding a new consumer means adding a subscription. The publisher does not change.
- A topic is not a replay log: a subscriber that was not subscribed when a message was published does not receive it.

### In practice
- Create a topic and two subscriptions in Service Bus:

```bash
az servicebus topic create --name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
az servicebus topic subscription create --name billing --topic-name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
az servicebus topic subscription create --name shipping --topic-name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
```

- On AWS, create an SNS topic and subscribe an SQS queue:

```bash
aws sns create-topic --name order-placed
aws sns subscribe --topic-arn <topic-arn> --protocol sqs --notification-endpoint <queue-arn>
```

- The SQS queue also needs an access policy that allows the topic to send to it. Without it, messages are silently not delivered.

### Common mistakes
- Using a queue when two systems both need every message: one consumer takes it and the other never sees it.
- Forgetting the queue policy that lets SNS write to the queue.
- Expecting a new subscriber to receive old messages.
- Sending one huge topic message that every subscriber must filter, instead of using filters or separate topics.

### Key terms
- **Topic:** a destination that copies each message to every subscription.
- **Subscription:** a subscriber's own view or queue of a topic.
- **Fan-out:** delivering one message to many consumers.
- **Filter:** a rule that selects which messages a subscription receives.

## Lesson 4: Events with Event Grid and EventBridge

A message usually carries a command or data to process. An **event** says that something happened. Event services route those notifications between cloud services.

### Key ideas
- An **event** is a small, factual record of a change, such as "a blob was created" or "a VM was stopped". The sender does not expect a particular reaction.
- **Azure Event Grid** routes events from a **source** (Azure services such as Blob Storage and resource groups, or your own app) to **handlers** such as Functions, Logic Apps, Service Bus queues and webhooks. A **subscription** says which events go where, with filters on event type and subject.
- **Amazon EventBridge** does the same on AWS. Events go to an **event bus**, and **rules** match events by their content and send them to **targets** such as Lambda, SQS and SNS. Many AWS services publish events to EventBridge on the default bus.
- Events are pushed to handlers with retries. Delivery is at least once, so handlers must be idempotent.
- Events are how you react to the cloud itself: resize an image when it is uploaded, tag a resource when it is created, alert when a security group changes.
- **Event-driven design** means services react to events instead of polling or being called directly. It fits well with serverless (Module 27), because a Function or a Lambda runs only when an event arrives.
- Choose the tool by the job: Event Grid and EventBridge for reacting to things that happened, Service Bus and SQS for work that must be processed reliably and in order.

### In practice
- Send an event when a file lands in a storage account to a function:

```bash
az eventgrid event-subscription create --name on-upload --source-resource-id <storage-account-resource-id> --endpoint-type azurefunction --endpoint <function-resource-id> --included-event-types Microsoft.Storage.BlobCreated
```

- Create an EventBridge rule on AWS that matches EC2 instances being stopped:

```bash
aws events put-rule --name ec2-stopped --event-pattern '{"source":["aws.ec2"],"detail-type":["EC2 Instance State-change Notification"],"detail":{"state":["stopped"]}}'
aws events put-targets --rule ec2-stopped --targets "Id=1,Arn=<target-arn>"
```

- Log or alert on events from your own subscription's activity so changes can be traced (Module 7 and the monitoring modules later in the path).

### Common mistakes
- Using events for work that must never be lost, without a queue behind the handler.
- Writing a handler that is not idempotent and then duplicating work when an event is delivered twice.
- Creating a rule that matches too much and triggers thousands of handler runs, which costs money.
- Forgetting that the handler needs permission to be called by the event service.

### Key terms
- **Event:** a record that something happened.
- **Event Grid:** Azure's event routing service.
- **EventBridge:** AWS's event bus and rules service.
- **Rule or subscription:** the filter that sends matching events to a target.

## Lesson 5: Retries and dead-letter queues

Messages fail: a database is down, a message is malformed, or the code has a bug. A good design retries what can recover and sets aside what cannot.

{{visual:service-bus-dead-letter}}

### Key ideas
- A **transient failure** goes away on its own (a timeout, a throttled call). A **permanent failure** never succeeds (a malformed order). Retry the first kind, not the second.
- Retry with **exponential backoff**: wait longer after each attempt, usually with a little randomness, so a recovering service is not overwhelmed.
- A **poison message** is one that fails every time. Without a limit it is retried forever and can block the queue or waste money.
- A **dead-letter queue (DLQ)** is a second queue where messages go after too many failed attempts. Nothing is lost, and people can inspect and fix them later.
- In Service Bus, every queue and subscription has a built-in DLQ. The **maximum delivery count** (default 10) says how many attempts before a message is dead-lettered. A message can also expire or be dead-lettered by your code.
- In SQS, a DLQ is a separate queue you attach with a **redrive policy** that sets `maxReceiveCount`. The DLQ must be the same type as the source (standard or FIFO).
- Set up an **alarm** on the DLQ: a growing DLQ means something is wrong. Messages can be moved back to the main queue (**redrive**) once the cause is fixed.
- Messages in a DLQ have a **retention period**. In SQS they expire after the queue's retention time, which is counted from the original send time, so do not leave them unreviewed.

### In practice
- Create an SQS dead-letter queue and attach it to the orders queue:

```bash
aws sqs create-queue --queue-name orders-dlq
aws sqs set-queue-attributes --queue-url <orders-queue-url> --attributes '{"RedrivePolicy":"{\"deadLetterTargetArn\":\"<dlq-arn>\",\"maxReceiveCount\":\"5\"}"}'
```

- In Service Bus, set the delivery count when you create the queue and read the DLQ later:

```bash
az servicebus queue create --name orders --namespace-name sb-contoso-orders --resource-group rg-orders --max-delivery-count 5
az servicebus queue show --name orders --namespace-name sb-contoso-orders --resource-group rg-orders --query countDetails.deadLetterMessageCount
```

- Write a short runbook: who is alerted when the DLQ is not empty, how to look at a message, and how to send it back.

### Common mistakes
- No dead-letter queue, so one bad message is retried forever.
- Setting the maximum receive count to 1, so a single transient error sends a good message to the DLQ.
- Never watching the DLQ, so lost orders go unnoticed until a customer complains.
- Replaying DLQ messages before fixing the cause, which only fails them again.

### Key terms
- **Poison message:** a message that fails every time it is processed.
- **Dead-letter queue:** a queue that holds messages that could not be processed.
- **Exponential backoff:** increasing the wait between retries.
- **Redrive:** moving messages from the DLQ back to the main queue.
