## 一、Reactor

**Reactor 事件循环原理图**
![[Pasted image 20261117190540.png]]
图片来源：TeskaLabs — Building High-Performance Application Servers。[查看原图](https://teskalabs.com/blog/__/building-high-performance-application-servers/event_loop.png?utm_source=chatgpt.com)
OS Kernel --> Linux内核，Event Loop --> `EventLoop` + `Epoll`，Handlers --> `Channel` 的事件回调及具体处理函数，Register / Unregister --> `epoll_ctl()` 的注册和删除操作，
Events --> `epoll_wait()` 返回的就绪事件，Read / Write --> `read()`、`write()` 等系统调用

**单 Reactor 单线程**
![[Pasted image 20261117191129.png]]
来源：[小林 Coding《高性能网络模式：Reactor 和 Proactor》](https://xiaolincoding.com/os/8_network_system/reactor.html?utm_source=chatgpt.com)
- `Reactor`：负责监听和分发事件。
    
- `Acceptor`：发现有新连接时，调用 `accept()`。
    
- `Handler`：发现客户端发来数据时，执行 `read()`、业务处理和 `send()`。
**只有一个 Reactor，也只有一个线程负责整个事件循环与业务处理。**

**单 Reactor 多线程**
![[Pasted image 20261117191341.png]]
来源：[小林 Coding：单 Reactor 多线程模型](https://xiaolincoding.com/os/8_network_system/reactor.html?utm_source=chatgpt.com)
```
客户端发送请求
      ↓
Reactor 检测读事件
      ↓
Handler 执行 read()
      ↓
任务提交到 ThreadPool
      ↓
Worker 执行业务计算
      ↓
结果交回 Reactor 线程
      ↓
Handler 发送响应
```
增加**线程池（Worker Thread Pool）**。这意味着业务计算可以由多个线程并行处理。
但是有一个关键问题：**所有网络连接的 I/O 事件仍然由同一个 Reactor 管理。**

**主从 Reactor 多线程**
![[Pasted image 20261117191530.png]]
来源：[小林 Coding：主从 Reactor 多线程模型](https://xiaolincoding.com/os/8_network_system/reactor.html?utm_source=chatgpt.com)
- `MainReactor`：负责监听新连接事件。
    
- `Acceptor`：执行 `accept()`，获取已连接的 socket。
    
- `SubReactor`：负责分配给自己的客户端连接。
    
- `Handler`：执行相应连接的 I/O 回调。
    
- `SubReactor` 所在工作线程：在图示模型中处理相应的网络 I/O 和业务逻辑。

```
  MainReactor
                         |
                       accept
                         |
                  分配客户端连接
                     /       \
                    v         v
               SubReactor1  SubReactor2
                    |         |
                 epoll 1   epoll 2
                    |         |
                 客户端A    客户端C
                 客户端B    客户端D
```
**不再只有一个线程负责所有连接的 I/O 事件，而是由多个 SubReactor 分担**

**代码角度理解 Reactor——EventLoop、Poller、Channel 如何协作？**
![[Pasted image 20261117191835.png]]
来源：[muduo Reactor 关键结构：Channel、Poller、EventLoop](https://www.cnblogs.com/woodineast/p/13597986.html?utm_source=chatgpt.com)


**理解多 Reactor 的核心——One Loop Per Thread**
![[Pasted image 20261117191928.png]]
来源：[图解 One Loop Per Thread：使用 muduo 网络库实现 Web 服务器](https://blog.csdn.net/znzxc/article/details/85318265?utm_source=chatgpt.com)

**I/O 线程与业务线程如何协作**
![[Pasted image 20261117192021.png]]
来源：[陈硕《Muduo network library》演示文稿，第 21 页](https://www.slideshare.net/slideshow/muduo-network-library/13477223?utm_source=chatgpt.com)

## 二、Proactor

**Proactor 核心原理图**
![[Pasted image 20261117213554.png]]
来源：[华为云开发者社区《高性能网络框架：Reactor 和 Proactor》](https://bbs.huaweicloud.com/blogs/266248?utm_source=chatgpt.com)，


**Proactor 时序图——看清 I/O 发生的时间顺序**
![[Pasted image 20261117213733.png]]
来源：[Pattern-Oriented Software Architecture：Proactor Pattern Dynamics](https://www.slideserve.com/julie/pattern-oriented-software-architecture-patterns-for-concurrent-distributed-systems-powerpoint-ppt-presentation?utm_source=chatgpt.com)


**应用程序提交任务，系统异步完成**
![[Pasted image 20261117213852.png]]
来源：[Proactor Pattern — Designing High-Performance Asynchronous I/O Systems](https://medium.com/@sachinklocham/proactor-pattern-designing-high-performance-asynchronous-i-o-systems-65c1a743fbcf?utm_source=chatgpt.com)


**多线程 Proactor——Windows IOCP 如何处理大量完成事件？**
![[Pasted image 20261117213949.png]]
来源：[IOCP (I/O Completion) 模型图解](https://gureunda.tistory.com/109?utm_source=chatgpt.com)

**Linux io_uring——从底层实现角度理解 Proactor**
![[Pasted image 20261117214032.png]]
来源：[Mattermost Engineering — Getting Hands-on with io_uring](https://developers.mattermost.com/blog/hands-on-iouring-go/?utm_source=chatgpt.com)
**io****_****uring 的 SQ/CQ 是 Linux 的 I/O 实现机制，而 Proactor 是上层设计模式，两者并不完全等价。**

**C++ 工程视角——Boost.Asio 如何实现 Proactor？**
![[Pasted image 20261117214127.png]]
来源：[Boost.Asio 官方文档：The Proactor Design Pattern](https://www.boost.org/latest/doc/html/boost_asio/overview/core/async.html?utm_source=chatgpt.com)
**Boost.Asio 可以使用 Reactor 作为底层实现，却向上层提供 Proactor 风格的接口。**



