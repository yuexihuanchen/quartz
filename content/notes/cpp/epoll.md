关键问题**如何让一个线程管理成百上千个网络连接，而不是把大量时间浪费在等待客户端发送数据上。**
## 1、为什么我们需要 epoll？

假设我们之前写了一个 Echo Server：
```cpp
while (true) {
    int client_fd = accept(listen_fd, nullptr, nullptr);

    char buf[1024];

    int n = recv(client_fd, buf, sizeof(buf), 0);

    send(client_fd, buf, n, 0);

    close(client_fd);
}
```
如果只有一个客户端，它看起来没问题。但是假如有三个客户端：
- 客户端 A：连接后一直不发送消息。
- 客户端 B：已经发送了 `"Hello"`。
- 客户端 C：也想连接服务器。

服务器正在执行：
```cpp
recv(client_A_fd, buf, sizeof(buf), 0);
```
由于 A 没有发送数据，默认的阻塞式 `recv()` 就会等待。
结果是什么呢？
![[Pasted image 20261115163537.png]]
这里的问题不是 CPU 算不过来。
而是服务器**把宝贵的执行机会浪费在等待某一个客户端**上。

那**epoll 的思路是什么？**
假设你是一家的餐厅服务员，传统的阻塞模型相当于：你站在A顾客旁边，问他要不要点餐，如果A一直不说话，你就一直站着，其他后面排队的顾客没人管。
epoll做法是**给每个顾客一个呼叫铃，谁准备好需要服务，服务员就去处理谁。** 核心变化只有一句话：**从“我主动等待某一个客户端”变成“内核告诉我哪些客户端当前可以进行 I/O”。**
![[Pasted image 20261118164652.png]]
来源：[How to Build a High-Performance TCP Server（2026）](https://www.chillvic.dev/p/how-to-build-a-high-performance-tcp?utm_source=chatgpt.com)
想象你是一名宿舍管理员，负责管理 10,000 间宿舍。
**select / poll：** 每次检查时，你都要拿着宿舍名单，逐个确认有没有人需要帮助。即使只有 3 间宿舍有需求，也要面对整个名单。
**epoll：** 你先把需要管理的宿舍登记在系统里。发生相关事件后，系统记录哪些宿舍需要处理，你主要关注已经就绪的那些宿舍。

## 2、**什么是 I/O 多路复用？**

I/O 指 Input/Output，也就是输入和输出。
在 Socket 编程中：
- `recv()`：输入，读取网络数据。
- `send()`：输出，发送网络数据。

“多路”指多个 I/O 对象，例如多个 Socket。
“复用”指通过一套事件等待和分发机制，在一个或少量线程中管理多个 I/O 对象。

**I/O 多路复用负责监视和通知，真正的数据读取仍然需要程序自己完成。**

所以：**I/O 多路复用 = 一个线程能够等待和处理多个 Socket 的就绪事件。**

==🔵**select、poll、epoll 有什么区别？**==
Linux 有三种经典 I/O 多路复用接口。

| 对比                 | select           | poll               | epoll   |
| ------------------ | ---------------- | ------------------ | ------- |
| 监视多个 FD            | 支持               | 支持                 | 支持      |
| 每次等待是否通常重新传入 FD 集合 | 是                | 是                  | 否，先注册   |
| 就绪结果               | 扫描 FD 集合         | 扫描 pollfd 数组       | 返回就绪事件  |
| 传统 FD 数量限制         | 常见 FD_SETSIZE 限制 | 没有 select 同类固定集合限制 | 受系统资源限制 |
| LT 模式              | 支持               | 支持                 | 支持      |
| ET 模式              | 不支持              | 不支持                | 支持      |
| Linux 大量连接场景       | 通常不优先            | 可用                 | 经常优先采用  |

- select：有 FD 数量限制。
    
- poll：没有 select 的固定数量限制。
    
- epoll：使用事件通知机制，适合大量连接。

### 1. select 是什么？
**select** 是一个函数，它支持最大的连接数是 1024 或者 2048，因为在 select 函数需要传入fd_set 参数，这个 fd_set 的长度取决于操作系统的位数 1024 或者 2048。
其中 fd_set 是一个 bitmap，当数据没有到缓冲区那么就是 0， 反之到了缓冲区就是 1。select 函数的功能是将 fd_set 遍历，判断标识位是否存在变化，若发生变化就发起中断处理。

select 是一种通过文件描述符集合来监视多个 FD 的方式。
它的基本使用方法是：

1. 创建 FD 集合。
    
2. 将需要监视的 FD 放进集合。
    
3. 调用 select()，等待 FD 就绪。
    
4. select() 返回后，检查哪些 FD 已经就绪。
    
5. 对就绪的 FD 进行读写操作。
    

select 使用的数据结构叫：`fd_set` 可以简单理解为一个位图（Bitmap）。
![[Pasted image 20261115171243.png]]

### 2、poll：对 select 的改进

==poll 是什么？==
poll 和 select 的核心功能基本一样：
监视多个 FD，等待其中某些 FD 就绪，然后返回就绪结果。
但 poll 不再使用 select 那种传统的固定大小 fd_set 位图。

而是使用一个数组：
```cpp
struct pollfd {
    int   fd;       // 文件描述符
    short events;   // 想监视的事件
    short revents;  // 实际发生的事件
};
```

**poll 解决了 select 的 FD_SETSIZE 限制，但是没有从根本上解决每次等待都需要遍历整个监视集合的问题。**

### 3、epoll：Linux 高并发场景的重要解决方案
前面讲了：
- select：每次传入 FD 集合，内核检查 FD 集合。
    
- poll：每次传入 FD 数组，内核检查 FD 数组。
    

两者都有一个共同的问题：
每次等待，都需要重新告诉内核：我想监视哪些 FD。
那么有没有办法：
第一次告诉内核需要监视哪些 FD，以后就不用每次重复传入了？
这就是 epoll 的核心设计思想。

**epoll** 的首次提出是在 Linux 2.6 内核中，他是为了解决 select 的缺点。
它定义了 epoll_event 结构体来处理，解决 select 存在最大链接数的限制。epoll 不会遍历所有的文件描述符（fd），epoll 会将准备就绪的文件描述符维护在一块指定的空间内，每次从其中取出已经准备就绪的文件描述符进行处理，大大提高了性能。

它与 select、poll 最大的区别在于：
**epoll 会在内核中维护一个长期存在的 FD 监视集合。** epoll 监听事件的描述符会放在一棵红黑树上
应用程序不需要每次等待时，都重新把所有需要监视的 FD 传给内核。

**Interest List（关注列表）**：保存你要求内核监视哪些 FD。
**Ready List（就绪列表）**：保存已经产生可处理事件的监视项。

### LT 模式和 ET 模式有什么区别？

先记住：
- LT：Level Triggered，水平触发。
    
- ET：Edge Triggered，边缘触发。
    
它们描述的是内核通知应用程序 I/O 事件的方式。

1. LT：水平触发
LT 是 epoll 默认的工作模式。
它的特点是：
只要 FD 仍然处于就绪状态，**内核就可以持续通知应用程序。**

2. ET：边缘触发
ET 的特点是：
当 FD 的状态发生变化时，内核通知应用程序。
它不像 LT 那样，只要还处于就绪状态就持续通知。

**LT 与 ET——最直观的接收缓冲区图**
![[Pasted image 20261118171626.png]]
来源：[阿里云开发者社区《Epoll 在 LT 和 ET 模式下的读写方式》](https://developer.aliyun.com/article/337968?utm_source=chatgpt.com)

**从信号变化角度理解 LT 和 ET**
![[Pasted image 20261118171834.png]]
来源：[RustMagazine：基于 epoll 实现异步操作](https://rustmagazine.github.io/rust_magazine_2021/chapter_5/rust-epoll-rdma.html?utm_source=chatgpt.com)
把 Socket 可读状态想象成一个电平信号：
- **LT：** 只要可读条件仍然满足，再次检查时仍能报告就绪。
    
- **ET：** 更关注就绪状态的变化，不保证持续可读时反复通知。


**一个 epoll 如何管理多个客户端？**
![[Pasted image 20261118171050.png]]
来源：[Linux 文件描述符与事件循环手绘图](https://medium.com/@hichamelmefeddel/building-a-shell-commands-interpreter-similar-to-bash-from-scratch-with-c-part-1-theory-64fdc141617d?utm_source=chatgpt.com)


**epoll 的核心原理——红黑树与就绪链表**
![[Pasted image 20261118171149.png]]
来源：[Linux 多路复用——epoll 图解](https://www.cnblogs.com/gpf1997/p/17799803.html?utm_source=chatgpt.com)
仔细观察右下角的 `eventpoll`，其中有两个核心结构：
`rbr`：红黑树，保存当前注册的关注项。
`rdlist`：就绪链表，管理等待返回给应用程序的就绪项目。
![[Pasted image 20261118171340.png]]
需要严谨一点：Linux 官方定义的是 _Interest List_ 和 _Ready List_ 的抽象语义

**完整执行过程——数据从网卡到 epoll_wait**
![[Pasted image 20261118171421.png]]
