- **Event（事件）：** 发生了什么事情，例如某个 socket 可以读取数据。
- **Channel（通道）：** 某个 fd 关注哪些事件、实际发生了哪些事件，以及对应的处理回调。
- **Epoll（I/O 多路复用器）：** 询问 Linux 内核哪些 fd 已经就绪。
- **EventLoop（事件循环）：** 不断等待事件、获取活跃 Channel，并调用对应的处理函数。

## 什么是 Event（事件）
某种值得程序关注的情况发生了.

![[Pasted image 20261119165432.png]]
图片来源：[Convex《Event Driven Programming: A Definitive Guide》](https://stack.convex.dev/event-driven-programming?utm_source=chatgpt.com)

**网络服务器里究竟有哪些 Event**
![[Pasted image 20261119165808.png]]
图片来源：[《Redis 为什么快？了解 I/O 多路复用》](https://www.leyeah.com/article/why-redis-fast-know-i-o-multiplexing-677991?utm_source=chatgpt.com)

## EventLoop（事件循环)
![[Pasted image 20261119165243.png]]

**事件处理是一个循环**
![[Pasted image 20261119170534.png]]
图片来源：[DEV Community《Concurrency Design Patterns》](https://dev.to/kanywst/concurrency-design-patterns-from-fundamental-theory-to-architecture-35j7?utm_source=chatgpt.com)



**Event 是一次具体的事情；EventLoop 是持续发现并处理这些事情的运行机制。**