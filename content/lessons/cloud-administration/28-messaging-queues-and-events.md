# Module 28: Messaging, Queues and Event-Driven Design

When one service calls another directly and waits, a slow or restarting service breaks every caller. Messaging puts a durable buffer between them. This module covers why services are decoupled, the queue services in Azure and AWS, publish/subscribe with topics, events, and what happens when a message cannot be processed. One example runs through it: an online shop called Contoso that takes orders on a web front end and has to bill, ship and email each one.

## Lesson 1: Why decouple services

Contoso's web front end takes an order and then calls an order processor, which charges the card, reserves stock and writes the order to a database. Once the processor has done its work, the front end tells the customer "thank you". By the end of this lesson you should be able to explain why that design is fragile, what a queue changes about it, and what new problems the change brings.

### How a direct call breaks

In the direct design, the front end sends a request to the processor and waits for the answer. This is called a **synchronous** call: the caller is stuck until the other side responds. Everything the front end promises depends on the processor being up, reachable and fast at that exact moment.

Follow what happens during a deployment. The operations team restarts the processor to install a new version, and for thirty seconds it does not answer. Every order placed in those thirty seconds gets an error. If the front end does not retry, the order is simply lost, and the customer may or may not have been charged. Now suppose the processor is not down but slow, because a database it uses is struggling. Each call takes ten seconds instead of one, the front end's threads pile up waiting, and soon the front end is slow too, even though nothing is wrong with it. This is **tight coupling**: a failure, a slowdown or a restart on the receiver becomes a failure for the sender.

### Putting a durable store in the middle

**Decoupling** means reducing how much one part depends on another being available right now. The usual tool is a queue, which is a managed store that sits between the two services and holds messages until someone is ready to read them. A **message** is a small piece of data with some properties, for example an order number, a customer ID and the items ordered.

The new flow is as follows. The front end writes the order message to the queue, receives confirmation that the queue has stored it, and immediately tells the customer the order was received. The processor reads messages from the queue at its own pace. If the processor restarts, nothing is lost, because the messages are waiting in the queue, and the processor carries on from where it left off when it comes back. The sender and receiver no longer need to be up at the same moment. The sender does not wait for the work to finish, which is what **asynchronous** means.

Both Azure and AWS sell queues as managed services, so you do not run or patch broker servers yourself. The service replicates stored messages so a single machine failure does not lose them.

### Absorbing bursts and scaling independently

A queue also changes how the system copes with a sudden rush. Suppose a sale starts and 5,000 orders arrive in one minute, while the processor can handle about 100 a minute. With direct calls, the processor is swamped and most orders fail. With a queue, the 5,000 messages are stored and the processor works through them at a steady rate. Smoothing a burst like this is called **load levelling**. If the backlog is too long for the customer's patience, you can start more processors reading from the same queue, and the front end does not change at all.

The same separation lets teams deploy and fail independently. The shop's front end can be released on Tuesday and the processor on Thursday. The queue is the agreed contract between them, and as long as the message format is understood by both, neither team has to coordinate its releases with the other.

### What decoupling costs

Nothing here is free. The first cost is that the customer experience changes. The front end can only say "we have your order", not "your order is complete", because the work has not happened yet. A queue is right for steps the customer does not wait for, such as sending the confirmation email, and wrong for steps they must see finished, such as taking the card payment and showing an approval.

The second cost is that processing becomes less predictable. Messages can arrive late, can arrive more than once, and in some queues can arrive out of order, so the receiver must be written to cope. We return to this in the next lesson.

The third is size. A message is not a file transfer. Queue services limit message size, and the limits are modest: Azure Storage queues allow 64 KB, for example, and Service Bus allows 256 KB on the Standard tier. If an order includes a large attachment, store the file in object storage and put only a reference to it in the message.

### In practice

- Draw the path of one request and mark every place a restart or an error would lose data. A direct call that is not retried is a loss point.
- Ask which steps the customer must wait for (taking payment) and which they do not (sending the confirmation email). Only the second kind belongs behind a queue.
- Check the cost model of the service you pick: queue services typically bill per operation and per amount of data, so check the current Azure and AWS pricing pages.

### Common mistakes

- Using a queue for a step the user must see finished, then showing a success page that is not true yet.
- Putting large payloads in messages and hitting the service's size limit.
- Assuming a message is processed exactly once. Plan for at least once.

### Key ideas

- A direct call ties the sender to the receiver's availability and speed. A slow or restarting receiver breaks the sender.
- A queue stores messages durably between them, so the sender carries on and the receiver reads when ready.
- A queue levels bursts and lets each side scale, deploy and fail on its own.
- The cost is asynchronous processing, messages that can be late, duplicated or out of order, and a size limit that means large data is stored elsewhere and referenced.

### Key terms

- **Message:** a small unit of data passed from a sender to a receiver.
- **Asynchronous:** the sender does not wait for the work to finish.
- **Load levelling:** using a queue to smooth bursts so the receiver works at a steady rate.
- **Decoupling:** reducing how much one part depends on another being available.
- **Tight coupling:** a design in which one part fails when another is slow or down.

## Lesson 2: Queues: Storage queues, Service Bus and SQS

A queue holds messages until a consumer takes them, and each message is handled by one consumer. Contoso has decided to put its orders in a queue. This lesson explains how a queue keeps a message safe while someone works on it, why that means a message can be delivered twice, and how to choose between the queue services in Azure and AWS.

### What happens between "received" and "done"

You might expect that reading a message removes it from the queue. If it did, a consumer that crashed halfway through an order would take the order with it. Queues avoid this by using a two-step handover. When a consumer asks for a message, the queue hands it over but keeps it, and hides it from other consumers for a period of time. If the consumer finishes the work, it tells the queue to delete the message, and it is gone. If the consumer crashes or takes too long, the hiding period ends and the message becomes visible again, so another consumer picks it up. This is how a restart no longer loses orders.

The hiding period has different names. In Amazon SQS and Azure Queue Storage it is the **visibility timeout**, and in Azure Service Bus it is a **lock** (in its default peek-lock mode). The idea is the same in all three. SQS and Azure Queue Storage default to thirty seconds, and a Service Bus lock defaults to one minute (the longest it can be set is five minutes, and the consumer can renew it). These are reasonable starts but often not the right value for your consumer. Set the period to a little longer than the longest normal processing time. If it is shorter than the work takes, the message reappears while the first consumer is still busy, and a second consumer starts the same order. Service Bus offers a second receive mode, receive-and-delete, which removes the message the moment it is handed over. That is cheaper and faster, but a crash then loses the message, so use it only for messages you can afford to lose. Also note that queue consumers normally poll, which means asking repeatedly whether a message is waiting. SQS long polling (the `--wait-time-seconds` option shown below) waits on the server side until a message arrives, which saves empty requests and cost.

### Why you must expect duplicates

That reappearing is also the source of duplicates. A consumer might finish the work but crash before it deletes the message, or the delete call might fail because of a network problem. The queue cannot tell the difference between "crashed before finishing" and "finished but could not say so", so it delivers the message again. This is **at-least-once delivery**, which is what the standard queues offer. Consumers must therefore be **idempotent**: handling the same order twice must give the same result as handling it once. For Contoso that might mean the processor records each order number it has handled, and quietly skips a repeat instead of charging the card a second time.

### Three services, three levels of feature

**Azure Queue Storage** is a simple queue that lives inside a storage account (module 40). It is cheap, it can hold a very large number of messages, and it is easy to use. Its messages are limited to 64 KB, it does not guarantee first-in-first-out order, and it has no automatic dead-letter queue. It suits plain buffering of large volumes of work.

**Azure Service Bus** is an enterprise message broker with many more features. Its queues can keep strict order for related messages using **sessions**, remove duplicates sent by the sender (duplicate detection), schedule delivery for later, group several operations in a transaction, and move failing messages to a built-in dead-letter queue. Its tiers are Basic, Standard and Premium, and topics (next lesson) need Standard or above. Standard messages can be up to 256 KB.

**Amazon SQS** is the AWS queue service. A **standard queue** offers very high throughput and at-least-once delivery, with ordering that is best effort. A **FIFO queue** (first in, first out) keeps order within a message group and avoids duplicates within a short deduplication window, at a lower throughput. SQS covers both the simple and the demanding cases.

| Need | Reasonable choice |
| --- | --- |
| Cheap, high-volume buffering in Azure | Queue Storage |
| Order, duplicate detection, dead-lettering or topics in Azure | Service Bus |
| Either of those on AWS | SQS (standard or FIFO) |

Only pay for a FIFO queue when order really matters. If Contoso's orders are independent of each other, a standard queue is faster and the consumer's idempotence already handles duplicates.

### Who may send and who may receive

Every request to these services must be authenticated, so decide who may do what. Give the front end permission only to send, and the processor permission only to receive, using roles and managed identities (module 14) instead of shared keys. Then a flaw in the front end cannot be used to read or empty the queue. The same reasoning applies to the processor: it should be able to receive and delete orders, but not create or delete queues. Shared keys and connection strings give a holder every right on the namespace and are hard to rotate, which is why role assignments to a managed identity are the better habit. Check each role's exact permissions in the documentation before you assign it.

### In practice

- Create a storage queue and add a message with the Azure CLI. `put` adds a message, and `peek` looks at the next one without hiding it:

```bash
az storage queue create --name orders --account-name stcontosoorders --auth-mode login
az storage message put --queue-name orders --content "order-1001" --account-name stcontosoorders --auth-mode login
az storage message peek --queue-name orders --account-name stcontosoorders --auth-mode login
```

- Create a Service Bus namespace, which is the container for queues and topics, and a queue inside it:

```bash
az servicebus namespace create --name sb-contoso-orders --resource-group rg-orders --location westeurope --sku Standard
az servicebus queue create --name orders --namespace-name sb-contoso-orders --resource-group rg-orders
```

- Create an SQS queue and send and receive a message with the AWS CLI. `--wait-time-seconds 10` makes the receive wait up to ten seconds for a message instead of returning at once:

```bash
aws sqs create-queue --queue-name orders
aws sqs send-message --queue-url <queue-url> --message-body "order-1001"
aws sqs receive-message --queue-url <queue-url> --wait-time-seconds 10
```

### Common mistakes

- Setting the visibility timeout shorter than the processing time, so a slow message is handed to a second consumer while the first is still working.
- Never deleting messages after processing, so they come back and are processed again.
- Choosing a FIFO queue when order does not matter and then hitting its lower throughput.
- Giving every service full access to the namespace instead of one send or receive role.

### Key ideas

- A received message is hidden, not removed. The consumer deletes it when done, and if it fails the message reappears for another consumer.
- Reappearing means at-least-once delivery, so consumers must be idempotent.
- Queue Storage is simple and large, Service Bus adds sessions, duplicate detection, dead-lettering and topics, and SQS offers standard and FIFO queues.
- Use separate send and receive permissions for each service.

### Key terms

- **Queue:** a store where each message is delivered to one consumer.
- **Visibility timeout:** the time a received message is hidden from other consumers.
- **Idempotent:** safe to run more than once with the same result.
- **FIFO:** first in, first out ordering.
- **At-least-once delivery:** a guarantee that a message is delivered one or more times, never zero.

## Lesson 3: Topics and publish/subscribe

A queue delivers each message to one consumer. That is wrong when several systems each need their own copy of the same message. Contoso's new order must reach billing, shipping and the email service, and each does a different job with it. If all three read from one queue, each would take some orders and the others would never see them. This lesson explains how a topic solves this and how it behaves in Azure and AWS.

### One message, many copies

In **publish/subscribe**, often shortened to pub/sub, a **publisher** sends a message to a **topic**. Every **subscriber** to that topic receives its own copy. The publisher does not know who the subscribers are, how many there are or what they do with the message. It announces "an order was placed", and whoever cares has signed up to hear it.

That gives a useful property for change. When Contoso adds a fraud-checking service next year, the team adds a new subscription for it, and the front end that publishes orders does not change. With the single-queue design, the front end would need to be modified to send to a fourth place.

### How Service Bus topics work

A Service Bus topic has one or more **subscriptions**, and each subscription behaves like its own queue. The topic copies each message into every subscription, and each subscriber then reads from its subscription at its own speed. A slow subscriber only slows itself: if the email service is down for an hour, its subscription fills up while billing and shipping carry on. Each subscription also has its own dead-letter queue (lesson 5).

A subscription can have **filters**, which are rules that select which messages it receives, based on properties set on the message. If the publisher sets a `region` property on each order, the shipping subscription for the EU could take only messages where `region = 'EU'`. This is better than every subscriber receiving everything and discarding most of it, and it saves the processing cost of the unwanted messages.

### How SNS and SQS work together on AWS

**Amazon SNS** (Simple Notification Service) is the AWS topic service. It pushes each message out to all of its subscribers, and a subscriber can be an SQS queue, a Lambda function (module 27), an HTTPS endpoint, an email address or an SMS number. The important difference is that SNS does not store messages for subscribers who are not ready. It delivers, with retries for some kinds of subscriber, and moves on.

So the common AWS design combines the two, called **fan-out**. Contoso publishes one order message to an SNS topic, and the billing, shipping and email systems each have their own SQS queue subscribed to the topic. Each system reads from its queue at its own pace and gets the queue's durability, retries and dead-letter queue. A failure in one queue does not affect the others. The Service Bus topic and subscription arrangement gives the same result in one product.

Two details trip people up. The SQS queue needs an access policy that allows the SNS topic to send messages to it. Without that policy the subscription may appear to be set up correctly while no messages arrive. And a topic is not a log you can replay: a subscriber that was not subscribed when a message was published will never receive it. A new subscriber starts with messages from the moment it signs up.

### Topic or queue?

Ask a simple question: does more than one system need to act on every message? If so, use a topic with a subscription for each. If the work is one job that any one of several identical workers can do, use a queue. The two combine well, as the fan-out shows, because a topic decides who gets a copy and a queue inside each subscription decides which worker does the job. Contoso's billing system might run four identical workers reading one billing subscription, so a surge of orders is shared among them, while shipping runs a single worker because its warehouse system handles one order at a time. Neither choice affects the other, and neither affects the publisher. The publisher only ever sees the topic. When the rule is that everything must reach everyone, a topic is also the simpler thing to reason about, because each subscriber's backlog can be looked at on its own.

### In practice

- Create a topic and two subscriptions in Service Bus:

```bash
az servicebus topic create --name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
az servicebus topic subscription create --name billing --topic-name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
az servicebus topic subscription create --name shipping --topic-name order-placed --namespace-name sb-contoso-orders --resource-group rg-orders
```

- On AWS, create an SNS topic and subscribe an SQS queue to it. The topic ARN and queue ARN are the unique names AWS gives each resource:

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

### Key ideas

- A topic copies each published message to every subscription. The publisher does not know the subscribers.
- A Service Bus subscription acts as its own queue, so a slow subscriber does not hold up the others, and filters select the messages it receives.
- SNS pushes to its subscribers and keeps nothing for late ones, so on AWS each consumer normally gets its own SQS queue (fan-out).
- New subscribers get only new messages. Adding a consumer means adding a subscription and does not change the publisher.

### Key terms

- **Topic:** a destination that copies each message to every subscription.
- **Subscription:** a subscriber's own view or queue of a topic.
- **Fan-out:** delivering one message to many consumers.
- **Filter:** a rule that selects which messages a subscription receives.
- **Publisher:** the sender of messages to a topic.

## Lesson 4: Events with Event Grid and EventBridge

A message usually carries a command or data to process, such as "ship this order". An **event** is different: it says that something happened. Cloud platforms generate events all the time, and event services route those notifications to whatever should react. Contoso wants to resize every product photo as soon as it is uploaded, and be alerted when someone stops a production VM. This lesson explains how events differ from messages, how Azure Event Grid and Amazon EventBridge work, and when to use them instead of a queue.

### Events and messages are different

An **event** is a small, factual record of a change, such as "a blob was created in this storage account" or "this VM was stopped". The sender states what happened and does not expect any particular reaction, and may not know who is listening. A message to a queue is usually closer to an instruction: the sender wants this job done, and the queue makes sure it is. That difference decides the tool. Use events to react to things that happened. Use queues for work that must be processed reliably.

**Event-driven design** means services react to events instead of polling to see whether something changed, or being called directly. It fits serverless computing (module 27) well, because a function runs only when an event arrives and costs nothing in between.

### How Azure Event Grid routes events

Azure Event Grid connects **sources** to **handlers**. A source is where events come from: Azure services such as Blob Storage, resource groups and subscriptions publish events automatically, and your own applications can publish custom ones. A handler is where events go, such as an Azure Function, a Logic App, a Service Bus queue or a webhook, which is a web address that receives HTTP calls.

An **event subscription** joins the two. It names a source, a handler, and filters on the event type and the subject, which is usually the path of the resource that changed. For Contoso, the subscription says "when a `Microsoft.Storage.BlobCreated` event comes from the product-photos container, call the resize function". Event Grid pushes each matching event to the handler and retries if the handler does not accept it.

### How Amazon EventBridge routes events

EventBridge does the same job on AWS with different words. Events arrive on an **event bus**. Many AWS services publish events to the account's default bus without any setup, for example when an EC2 instance changes state. A **rule** on the bus matches events by their content, using an event pattern written in JSON, and sends matching events to one or more **targets**, such as a Lambda function, an SQS queue or an SNS topic. Contoso's alert is one rule: match events from `aws.ec2` where the new state is `stopped`, and send them to a topic that emails the team.

### A worked example: the product photo

Follow one photo through the Azure version of Contoso's design. A staff member uploads `red-shoe.jpg` to the `product-photos` container. Blob Storage records the new blob and publishes a `BlobCreated` event with the container, the file name and its size. Event Grid looks at its event subscriptions, finds the one for this container and event type, and sends the event to the resize function. The function reads the event, opens the file named in it, writes a smaller copy to a second container and finishes. The upload itself never waited for any of this, and nobody wrote code to ask the storage account whether new files had arrived.

The point of the event is that it is small. It says which file appeared, and the handler goes and fetches the data. If the function is broken that day, uploads still succeed. What you lose is the reaction, which is why important reactions should be put behind a queue.

### Reliability and cost

Delivery in both services is at least once, with retries, so handlers must be idempotent, just as queue consumers are. Retries are not unlimited. If a handler is down for long enough the event is eventually dropped or sent to a dead-letter location, depending on how you configure it. So when losing an event is unacceptable, send the event into a queue and let the handler read from there, which gives you durability and the dead-letter handling from lesson 5.

Cost deserves care too. A rule that matches too widely triggers a handler for every matching event, and each run may be billed. Write narrow filters, and test a new rule with a harmless target before pointing it at something expensive. Finally, the event service must be allowed to call the handler: the function needs to accept calls from Event Grid, or the EventBridge target needs a role that lets EventBridge invoke it. A missing permission looks like events that never arrive.

### In practice

- Send an event when a file lands in a storage account to a function. `--included-event-types` limits the subscription to blob creation:

```bash
az eventgrid event-subscription create --name on-upload --source-resource-id <storage-account-resource-id> --endpoint-type azurefunction --endpoint <function-resource-id> --included-event-types Microsoft.Storage.BlobCreated
```

- Create an EventBridge rule on AWS that matches EC2 instances being stopped, then attach a target to it:

```bash
aws events put-rule --name ec2-stopped --event-pattern '{"source":["aws.ec2"],"detail-type":["EC2 Instance State-change Notification"],"detail":{"state":["stopped"]}}'
aws events put-targets --rule ec2-stopped --targets "Id=1,Arn=<target-arn>"
```

- Log or alert on events from your own subscription's activity so changes can be traced (module 7 and the monitoring modules later in the path).

### Common mistakes

- Using events for work that must never be lost, without a queue behind the handler.
- Writing a handler that is not idempotent and then duplicating work when an event is delivered twice.
- Creating a rule that matches too much and triggers thousands of handler runs, which costs money.
- Forgetting that the handler needs permission to be called by the event service.

### Key ideas

- An event records that something happened and does not instruct anyone. A queue message usually asks for a job to be done.
- Event Grid sends events from sources to handlers using event subscriptions with filters. EventBridge sends events from a bus to targets using rules.
- Delivery is at least once with limited retries, so handlers must be idempotent, and important work should go through a queue.
- Narrow filters control cost, and the event service needs permission to call the handler.

### Key terms

- **Event:** a record that something happened.
- **Event Grid:** Azure's event routing service.
- **EventBridge:** AWS's event bus and rules service.
- **Rule or subscription:** the filter that sends matching events to a target.
- **Webhook:** a web address that receives an HTTP call when something happens.

## Lesson 5: Retries and dead-letter queues

Messages fail. Contoso's database is down for two minutes, a message arrives with a missing customer number, or a bug in the processor throws an error on one kind of order. A good design retries what can recover and sets aside what cannot, without losing anything and without anyone having to watch the queue all day. This lesson explains how to tell the two kinds of failure apart, how retries are paced, and how a dead-letter queue catches the rest.

### Retry the failures that can recover

A **transient failure** goes away on its own: a timeout, a throttled call, a database restarting. A **permanent failure** will never succeed however often you try, such as a malformed order. Retrying a transient failure is the right response. Retrying a permanent one only wastes effort.

When you retry, do not retry instantly and constantly. If a service is struggling and every client hammers it again every second, it cannot recover. **Exponential backoff** waits longer after each failed attempt: for example one second, then two, four, eight. Adding a small random delay, called jitter, stops many clients retrying at the same instant. Queues give you a form of retry without extra code: when a consumer fails to delete a message, it reappears after the visibility timeout and is tried again (lesson 2).

### Poison messages

Some messages fail every time. Maybe the order refers to a product that no longer exists, or contains data that crashes the parser. This is a **poison message**. Without a limit it is received, fails and reappears again and again for ever. It wastes processing, fills the logs, and in queues that must keep order it can block the messages behind it.

The fix is a limit on attempts, and somewhere for the message to go when the limit is reached. That place is the **dead-letter queue (DLQ)**: a second queue that holds messages that could not be processed. Nothing is lost, the main queue carries on, and people can inspect the failed messages and decide what to do with each.

### How Service Bus handles it

Every Service Bus queue and every topic subscription has a dead-letter queue built in. You do not create it, and you cannot delete it. The setting that feeds it is the **maximum delivery count**, which defaults to 10. Each time a message is delivered under a lock and then abandoned or the lock expires, its delivery count goes up, and when the count exceeds the limit the message moves to the DLQ. A message can also be dead-lettered because its time to live ran out, or by your own code when it decides a message is unacceptable. Each dead-lettered message carries a reason and a description, so you can see why. The messages stay in the DLQ until someone retrieves and completes them. You read the DLQ at the path `<queue>/$deadletterqueue`, and the Service Bus Explorer in the Azure portal lets you look at messages and resend them.

### How SQS handles it

In SQS the dead-letter queue is an ordinary queue you create yourself and then attach to the source queue with a **redrive policy**. The policy names the DLQ and sets `maxReceiveCount`, the number of times a message may be received before it moves. The DLQ must be in the same account and Region as the source queue, and a FIFO source queue needs a FIFO dead-letter queue. A **redrive** moves messages from the DLQ back to the source queue once the cause is fixed, and the SQS console offers this.

Watch the retention period. On a standard queue a message's expiry is counted from when it was first sent, and it does not restart when the message moves to the DLQ. A message that spent a day in the source queue has one day less in a DLQ with the same retention. So give the DLQ a longer retention period than the source queue. A message that expires in a DLQ is gone for good.

### Watching the dead-letter queue

A dead-letter queue nobody looks at is a place where lost orders pile up quietly. Treat a message in the DLQ as an incident signal. Create an alarm on the DLQ's message count (in Azure Monitor or CloudWatch) so that a non-empty DLQ alerts a person. Write down what they should do: look at the reason, decide whether the message is bad data or a bug, fix the cause, and only then send the messages back. Replaying messages before the fix just fails them again and refills the DLQ.

{{visual:service-bus-dead-letter}}

### In practice

- Create an SQS dead-letter queue and attach it to the orders queue with a redrive policy:

```bash
aws sqs create-queue --queue-name orders-dlq
aws sqs set-queue-attributes --queue-url <orders-queue-url> --attributes '{"RedrivePolicy":"{\"deadLetterTargetArn\":\"<dlq-arn>\",\"maxReceiveCount\":\"5\"}"}'
```

- In Service Bus, set the delivery count when you create the queue and read the dead-letter count later:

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

### Key ideas

- Retry transient failures with exponential backoff, and do not retry permanent ones.
- A poison message fails every time, so cap the attempts and move it aside.
- Service Bus has a built-in DLQ per queue and subscription, fed by a maximum delivery count that defaults to 10. In SQS you create the DLQ and attach it with a redrive policy and `maxReceiveCount`.
- Set a longer retention on the DLQ, alarm on it, fix the cause and then redrive.

### Key terms

- **Poison message:** a message that fails every time it is processed.
- **Dead-letter queue:** a queue that holds messages that could not be processed.
- **Exponential backoff:** increasing the wait between retries.
- **Redrive:** moving messages from the DLQ back to the main queue.
- **Transient failure:** a failure that goes away by itself and is worth retrying.
