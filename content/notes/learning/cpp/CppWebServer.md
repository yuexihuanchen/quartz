## 1，从一个最简单的socket开始

![[Pasted image 20261114200000.png]]
### 1、socket 到底是什么？
**socket() 就是创建一个网络通信端点。**
它相当于先创建一个可以进行网络通信的对象。
注意：创建出来不代表已经开始监听，也不代表已经连接了客户端。
它只是做好了通信的准备。
==🔵举个例子==：假如你开了一家餐厅，需要什么？一个餐厅的经营场所，一个对外公布的地址，一个接待顾客的窗口，顾客来之后需要有人接待。 ***TCP服务器也类似***，其中
创建餐厅的经营场所-->socket()，公布餐厅的地址-->bind()，开门迎客-->listen()，接待具体顾客-->accept()，顾客主动来到餐厅-->connect()。

好了，说了这么多 socket()到底是什么？ 在linux中，Socket 可以通过一个文件描述符（File Descriptor，简称 FD）来操作。
```cpp
int sockfd = socket(AF_INET, SOCK_STREAM, 0);
```
如：sockfd = 3 ，为什么是3？
因为 Linux 进程默认有三个标准文件描述符：

|FD|含义|
|---|---|
|0|标准输入 stdin|
|1|标准输出 stdout|
|2|标准错误 stderr|
|3|下一个可用的文件描述符（通常如此）|

**sockfd 只是一个编号，通过它，进程可以找到内核中对应的 Socket 对象。**

```cpp
#include <sys/socket.h>

int sockfd = socket(AF_INET, SOCK_STREAM, 0);
```
**1. 第一个参数：AF_INET** 表示使用 IPv4 地址族。
如果使用 IPv6，则是：AF_INET6
**2. 第二个参数：SOCK_STREAM** 表示使用面向连接的字节流通信方式，通常对应 TCP。
还有 SOCK_DGRAM，通常对应 UDP。
**TCP 是字节流，不是消息流。**，比如客户端发送：
```
Hello
World
```
服务器不一定恰好收到两次数据。
可能一次收到：
```
HelloWorld
```
也可能分多次收到。
**3. 第三个参数：0** ，表示让系统根据前两个参数自动选择合适的协议。

###  2 sockaddr_in 是什么

```cpp
int sockfd = socket(AF_INET, SOCK_STREAM, 0);
```
我们创建了一个 Socket。
但现在有个问题：
**这个 Socket 应该使用哪个 IP 地址？哪个端口？**
Linux 怎么知道你希望服务器监听 `127.0.0.1:8888`？
答案就是：`sockaddr_in`。

**先理解 IP 和端口**
***IP 地址就像一栋大楼的地址，端口就像大楼里面不同的房间。***
![[Pasted image 20261114205010.png]]

所以一个网络服务的地址通常由两部分组成： IP地址 + 端口号
那么**sockaddr_in 是什么结构体？**
```cpp
struct sockaddr_in {
    sa_family_t    sin_family;
    in_port_t      sin_port;
    struct in_addr sin_addr;
    unsigned char  sin_zero[8];
};
```
它主要包含：

|成员|含义|示例|
|---|---|---|
|sin_family|地址族|AF_INET|
|sin_port|端口|8888|
|sin_addr|IPv4 地址|127.0.0.1|
|sin_zero|填充字段|通常不用管|
其中，```addr.sin_port = htons(8888);``` 这里有一个重要知识点：***网络字节序。***
为什么要使用 `htons()`？
因为不同 CPU 可能使用不同的字节序。
- 主机字节序：当前计算机使用的字节排列方式。
    
- 网络字节序：统一规定使用大端序（Big Endian）

**`htons` 的含义：Host to Network Short
把主机字节序的 16 位整数转换成网络字节序。**

类似的还有：

|函数|含义|
|---|---|
|htons|主机序 → 网络序，16 位|
|ntohs|网络序 → 主机序，16 位|
|htonl|主机序 → 网络序，32 位|
|ntohl|网络序 → 主机序，32 位|
### 3、bind()：给 Socket 分配一个 IP 和端口

==🔵为什么需要 bind()？==
```cpp
int sockfd = socket(AF_INET, SOCK_STREAM, 0);
```
此时我们只是创建了一个 Socket。
假设你是客户端，你想连接某个服务器。
你必须知道：
```
服务器 IP：127.0.0.1
服务器端口：8888
```
但是，如果你是服务器呢？
客户端怎么知道你的服务器在哪里？
所以服务器需要一个固定的、客户端可以访问的地址。
这就是 `bind()` 的作用。
**bind()：将一个 Socket 与指定的本地 IP 地址和端口绑定。** 可以理解为给刚创建的 Socket 分配一个网络地址。

**bind() 的函数原型**
```cpp
#include <sys/socket.h>

int bind(
    int sockfd,
    const struct sockaddr *addr,
    socklen_t addrlen
);
```
三个参数：

|参数|含义|
|---|---|
|sockfd|要绑定的 Socket 文件描述符|
|addr|需要绑定的 IP 和端口|
|addrlen|地址结构体的长度|

### listen()：让服务器开始监听

**绑定端口不等于开始接受连接。**`listen()` 就是让服务器进入监听状态。
```cpp
#include <sys/socket.h>

int listen(int sockfd, int backlog);
```
两个参数：

| 参数      | 含义                     |
| ------- | ---------------------- |
| sockfd  | 需要进入监听状态的 Socket       |
| backlog | 等待被 accept 接受的连接队列长度限制 |
**backlog 到底是什么？**
此时有 100 个客户端同时发起连接。
但是服务器程序当前只处理到了某个任务，还没有及时调用 `accept()`。
那么已经完成 TCP 握手、正在等待程序 `accept()` 的连接，就需要排队。
这就是 backlog 所涉及的队列。
![[Pasted image 20261114210747.png]]
这里需要理解两个队列：
1. SYN 队列：保存尚未完成 TCP 握手的连接请求。
    
2. Accept 队列：保存已经完成握手、等待应用程序 accept 的连接。

### 4、accept()：服务器真正接待客户端

函数原型：
```cpp
#include <sys/socket.h>

int accept(
    int sockfd,
    struct sockaddr *addr,
    socklen_t *addrlen
);
```
三个参数：

|参数|含义|
|---|---|
|sockfd|服务器监听 Socket|
|addr|保存客户端的地址信息|
|addrlen|客户端地址长度，输入输出参数|

**accept() 为什么会返回一个新的 FD？**
假设服务器创建 Socket 后：
```
listenfd = 3
```
客户端连接成功后：
```
int connfd = accept(listenfd, ...);
```
返回：
```
connfd = 4
```
为什么要返回新的 FD？
因为监听和通信是两件不同的事情。

- `listenfd`：专门负责监听，接受新的客户端连接。
    
- `connfd`：负责与某一个具体客户端通信

假设：
```
服务器监听 FD：3

客户端 A 连接：
accept() 返回 FD 4

客户端 B 连接：
accept() 返回 FD 5

客户端 C 连接：
accept() 返回 FD 6
```
这样服务器就能同时管理多个客户端。

这也是后面高并发服务器架构的基础。
**请牢牢记住：accept() 不会把监听 Socket 变成通信 Socket，而是创建一个新的已连接 Socket。**

**为什么 accept() 会阻塞？**
```cpp
int connfd = accept(sockfd, nullptr, nullptr);
```
但此时没有任何客户端连接。那么程序怎么办？
默认情况下，`accept()` 会一直等待。这叫作阻塞（Blocking）。

例如：
```cpp
printf("Before accept\n");

int connfd = accept(sockfd, nullptr, nullptr);

printf("After accept\n");
```

运行结果：

```
Before accept
```

程序停在这里。
直到有客户端连接成功，才继续输出：

```
After accept
```
==这就是阻塞式 I/O。==

### 5、connect()：客户端主动连接服务器

**connect() 的作用**
函数原型：
```cpp
int connect(
    int sockfd,
    const struct sockaddr *addr,
    socklen_t addrlen
);
```
参数：

|参数|含义|
|---|---|
|sockfd|客户端自己的 Socket|
|addr|想要连接的服务器地址|
|addrlen|地址结构体长度|
客户端调用 `connect()`，就相当于告诉操作系统：我要连接这个 IP 和端口。

**connect() 和 accept() 有什么关系？**
![[Pasted image 20261114215044.png]]
通俗理解：
1. 客户端：你好，我想和你建立连接。
    
2. 服务器：收到，我也准备好了。
    
3. 客户端：好的，我们正式建立连接。
这就是 TCP 三次握手。

那么这三个步骤与我们的代码有什么关系？
- 客户端调用 `connect()`，发起连接过程。
    
- Linux 内核中的 TCP 协议栈负责完成握手。
    
- 握手完成后，连接进入服务器的 Accept 队列等待应用程序接收。
    
- 服务器调用 `accept()`，取出连接并获得新的 FD。

**注意：accept() 并不是执行 TCP 三次握手的函数。三次握手主要由内核 TCP 协议栈完成。**