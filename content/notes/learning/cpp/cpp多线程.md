## 1、进程、线程
==进程==：资源分配的基本单位，拥有独立的虚拟地址空间。不同的进程默认不能直接访问对方内存，隔离性较好 但是创建和切换开销也大。
我们编写的代码只是存储在硬盘里的静态文件，通过编译后会生成二进制可执行文件，当运行这个可执行文件后，会装载道内存中，接着cpu会执行程序中的每条指令，这个运行中的程序就是***进程***。
==线程==：进程内的执行单元，操作系统调度的基本单位，同一进程内的线程共享堆、全局变量和打开的文件资源 但各自有独立的栈和寄存器上下文，共享数据方便。
==协程==：由语言运行时或协程库在用户态调度的执行单元，协程切换不需要内核，开销较小。**协程要依托线程执行，不会凭空增加cpu的并行能力**。

如果把整个比作一个外卖店，则***进程***相当于整家店，拥有自己的地址和空间资源。***线程***相当于店里的员工负责做菜、接单、打包等任务。***并发（concurrency）*** 表示一名员工在不同任务之间切换，或多个员工同时推进多个任务。***并行（parellelism）*** 多名员工同一时刻真正执行不同的任务。
==并发==：多个任务在**同一段时间内交替推进**，不要求在同一时刻执行。
==并行==：多个任务在**同一个时刻同时进行**，通常要多个cpu核心。
两个术语都是指**使用可调配的硬件资源同时运行多个任务**，但***并行更强调性能***。当人们谈及并行时，主要关心的是***利用可调配的硬件资源提升大规模数据处理的性能***；当谈及并发时，主要关心的是***分离关注点或响应能力***

![[Pasted image 20261021085559.png]]

#### 1、==🟡std::thread==
```
#include <iostream>
#include <thread>

void work() {
    std::cout << "子线程正在工作\n";
}

int main() {
    std::thread t(work); // 当执行到这时，系统会尝试创建一个新线程，让他执行work()

    std::cout << "主线程正在工作\n";

    t.join();  // 可以理解为 主线程对新线程说，你先把自己的工作做完，我在这等你；你结束后，我再继续往下运行。 即等待线程执行结束

    return 0;
}


// 输出可能是： 
		子线程正在工作
		主线程正在工作
	也可能是：
		主线程正在工作
		子线程正在工作
	还有可能因多个线程同时输出而出现内容交错
```
main()主程序在执行的函数，work()希望让新线程执行的任务，t一个新创建的std::thread对象，用来管理新创建的线程

如果不加```t.join();``` 即
```
int main() {
    std::thread t(work);
    return 0;
}
```
这个程序不是简单地“主线程退出，子线程被自动回收”。
它的问题在于t离开作用域并析构时，若仍处于`joinable()`状态，`std::thread`的析构函数会调用`std::terminate()`，导致程序异常终止。
所以对于`std::thread`: **`join`等待线程结束**；**`detach()`:将线程与整个管理对象分离**。
若**两者都不调用**，线程对象仍可关联线程时析构，**导致`std::terminate()`**
同一个线程对象不能重复`join()`，可以用
```
if (t.joinable()) {
    t.join();
}
```
判断它是否仍关联一个可以等待的线程。**`joinable()` 不等于“线程还在运行”**。即使线程函数已经执行结束，在调用 `join()` 或 `detach()` 之前，它仍可能是 `joinable()` 的。
==`join()`== 相当于等待员工完成任务，再继续下一步。
==`detach()`==安排好任务后不再通过这个线程对象等待或管理员工。**存在危险，可能还使用你提供的数据，而这数据已经不存在了**。
**`sleep_for()`不是线程同步机制**

**线程传参需要==`std::ref()`==**
比如：
```
void add(int& x) { 
	x++; 
}

int main(){
	int num = 10;
	std::thread t(add, num);
	t.join();
}
```
这段代码不能通过标准 C++ 编译。
因为`std::thread`默认把传入的普通参数保存为经过类型退化处理的独立值，然后用于调用线程函数。尽管 `add()` 需要的是 `int&`，线程并不会因此自动保留外部 `num` 的引用关系

应该这样写：
```
int num = 10;
std::thread t(add, std::ref(num));

t.join();

std::cout << num;
```
`std::ref()` 到底做了什么？
简单理解：`std::ref(num)`生成一个 `std::reference_wrapper<int>` 对象。这个对象保存对 `num` 的引用关系，并在调用目标函数时提供相应的引用。
- |`std::thread t(work, num)`|默认按值保存参数|
- |`std::thread t(work, std::ref(num))`|让线程函数通过引用访问原变量|
- |`std::thread t(work, std::cref(num))`|通过常量引用访问原变量|
**引用传参解决的是“访问同一个对象”的问题，不意味着访问一定线程安全**

#### 2、线程管控
==线程所有权转移==，首先线程**不允许复制构造和复制赋值**，即不可以`std::thread t2 = t1;`;
但是**可以移动**即`std::thread t2 = std::move(t1);`.
那么`std::move`到底转移了什么
![[Pasted image 20261024223852.png]]
- 移动构造：可以从一个已有线程的对象转移所有权。
- 移动赋值：目标对象必须不再关联可汇合线程。
- 移动之后：源对象不再管理被转移的线程。
- 线程执行本身与线程管理对象是两个不同的概念。

 joining_thread：给线程配一个“善后管家”
**一句话总结：`joining_thread` = `std::thread` 的 RAII 包装，析构时自动 `join()`，让“忘记 join 导致程序崩溃”这类事故从语法上不可能发生。** 它是 `std::jthread`（C++20）的前身。
![[Pasted image 20261025093751.png]]

==容器存储==
|`emplace_back(work, i)`|可以|直接在容器内构造线程|
|`push_back(std::move(t))`|可以|将已有线程对象移动进去|
|`push_back(t)`|不可以|需要复制一个不可复制的线程对象|

==hardware_concurrency==这个函数返回一个提示值，表示当前硬件环境支持的并发线程数量，但是**它不是绝对的 CPU 物理核心数，也不保证就是最优线程数。**
因此，不能简单地认为“CPU 有 16 个逻辑处理器，就必须创建 16 个线程”。创建线程本身有开销，线程太多还可能增加调度和上下文切换成本。

#### 3、互斥与死锁
`std::mutex` 理解成一把只能由一个线程持有的锁。
```
#include <mutex>

std::mutex mtx;
int shared_data = 100;

void add() {
    mtx.lock();

    ++shared_data;

    mtx.unlock();
}
```
执行过程：
1. 线程调用 `mtx.lock()`。
2. 如果锁没有被其他线程持有，线程获得锁。
3. 如果锁已经被其他线程持有，当前线程需要等待。
4. 完成共享数据的修改后，调用 `mtx.unlock()`。
5. 其他等待线程才有机会获得锁。

这里有一个重要概念：临界区（Critical Section）
**临界区就是访问共享资源、需要受到同步保护的代码区域。**

存在问题：
```
mtx.lock();
// 操作共享数据
mtx.unlock();
```
这种写法存在一个问题：如果中间发生异常，或者函数提前 `return`，就可能没有执行 `unlock()`

解决办法就是你上一篇已经接触过的 RAII。
**使用 std::lock_guard**
```
void update() {
    std::lock_guard<std::mutex> lock(mtx);

    ++shared_data;
}
```
这里发生了什么？
- 创建 `lock` 时，自动对 `mtx` 加锁。
    
- 执行共享数据操作。
    
- 离开当前作用域时，`lock` 析构。
    
- 析构时自动释放锁。

==线程安全的数据结构==
设计一个线程安全栈 `threadsafe_stack1`。
它有三个主要操作：
```
push()
pop()
empty()
```
其中 `empty()` 大致如下：
```
bool empty() const {
    std::lock_guard<std::mutex> lock(m);
    return data.empty();
}
```
这个函数是线程安全的：检查栈是否为空时，其他线程不能同时进入同一把锁保护的临界区

假设栈里只有一个元素：
```
栈顶
 ┌─────┐
 │  10 │
 └─────┘
```
现在有两个线程：
```
// 线程 A
if (!safe_stack.empty()) {
    safe_stack.pop();
}

// 线程 B
if (!safe_stack.empty()) {
    safe_stack.pop();
}
```
你可能认为 `empty()` 已经加锁，所以没有问题。
实际上，问题出在 `empty()` 返回之后。
![[Pasted image 20261025113050.png]]
因此，你不能把：
```
if (!safe_stack.empty()) {
    safe_stack.pop();
}
```
当作一个整体的原子操作。
即使 `empty()` 和 `pop()` 各自内部都加了锁，两个函数之间仍然存在时间窗口。

==那么怎样设计真正安全的 pop()？==
最直接的思路是：
把 **“检查栈是否为空”和“弹出元素”放在同一次加锁操作中完成**。
例如：
```
T pop() {
    std::lock_guard<std::mutex> lock(m);

    if (data.empty()) {
        throw empty_stack();
    }

    T element = data.top();
    data.pop();

    return element;
}
```
这样，栈为空的检查和出栈操作就由同一把锁保护。

==如何避免死锁？==
方法一：**统一加锁顺序**
最直接的方法是规定：不管哪个线程，都必须先拿锁 1，再拿锁 2。
例如：
```
void safe_work() {
    std::lock_guard<std::mutex> lock1(t_lock1);
    std::lock_guard<std::mutex> lock2(t_lock2);

    // 同时操作两份受保护的数据
}
```
只要所有需要同时获取两把锁的代码都遵循相同顺序，就能避免这种由锁顺序相反引起的循环等待

方法二：**使用 std::lock**
C++ 提供了 `std::lock()`，可以同时获取多个互斥锁，并采用避免死锁的加锁算法。
例如：
```
std::lock(t_lock1, t_lock2);
```
执行后，这两把锁都已经被当前线程锁定。`std::lock()` 本身不会在作用域结束时自动解锁，因此仍然需要管理锁的释放。
原文使用的是 `std::adopt_lock`：
```
std::lock(t_lock1, t_lock2);

std::lock_guard<std::mutex> guard1(
    t_lock1, std::adopt_lock
);

std::lock_guard<std::mutex> guard2(
    t_lock2, std::adopt_lock
);
```
这里的 `std::adopt_lock` 可以理解为：**这把锁已经被当前线程获取了，请让这个管理对象接管它的释放责任，而不是再次加锁。**
随后，两个 `lock_guard` 在离开作用域时分别释放对应的锁。

方法三：**C++17 的 std::scoped_lock**
如果你使用 C++17 或更新标准，通常可以写得更简洁。
```
#include <mutex>

void safe_work() {
    std::scoped_lock lock(t_lock1, t_lock2);

    // 同时操作两份受保护的数据
}
```
它会安全地获取多个锁，并在对象析构时自动释放。

层级锁 `hierarchical_mutex` 是什么？
层级锁解决的是： **怎样强制所有线程遵守加锁顺序，而不是只靠程序员自觉？**
```cpp
hmtx1.lock();  // 当前线程持有 1000 层锁
hmtx2.lock();  // 再获取 500 层锁，允许

hmtx2.unlock();
hmtx1.unlock();
```
释放顺序通常与获取顺序相反，类似栈：
先获得的锁，后释放；
后获得的锁，先释放。



## 2、进程间的通信
### 1 管道
所谓管道就是**内核里的一串缓存**
| 匿名管道 单向传输
命名管道（FIFO）
![[Pasted image 20261021092315.png]]
如何进行进程间的通信？
利用```fork``` 创建子进程,子进程会复制父进程的文件描述符
![[Pasted image 20261021092946.png]]
对于**匿名管道 通信范围是存在父子关系的进程**，因为管道没有实体，只能fork来复制父进程fd文件描述符来通信。
对于**命名管道 可以在不想关的进程之间通信**，提前创建了一个类型为管道的设备文件，在进程中使用这个文件就可以互相通信。

### 2 消息队列
保存在内核中的消息链表，适合频繁的交换数据，但是不足是通信不及时、附件大小有限制，同时通信过程中存在用户态与内核态之间的数据拷贝开销。

### 3 共享内存
拿出一块虚拟地址空间，映射到相同的物理内存中

### 4 信号量
为了防止多进程竞争共享资源
**信号量是一个整形计数器，用于实现进程间的互斥与同步，不用于缓存进程间通信的数据**

### 5 信号
异常情况下的工作模式
异步通信机制

### 6 socket
以上都是同一台主机间的进程通信，想要***跨网络与不同主机上的进程间通信***就要用socket，
socket不仅可以跨网络 也可以在同主机上通信
![[Pasted image 20261021101054.png]]



每个进程的用户空间都是独立的不能相互访问，这就需要借助内核空间实现进程间的通信，因为每个进程都共享同一个内核空间

## 3、多线程冲突
==互斥== 保证一个线程在临界区执行时，其他线程被阻止进入临界区，即这段代码在执行过程中，最多只能出现一个线程。
**互斥解决了并发进程/线程的临界区使用问题**
==同步== 在并发进程/线程在一些关键的可能需要**互相等待与互通消息**，这种相互制约的等待与互通信息称为线程/进程同步

## 4、锁
### （1）、基本锁介绍：
==🟡 1、互斥锁==：加锁失败后，线程会**释放cpu**，给其他线程。
	互斥锁是一种 **独占锁**  如当线程A加锁成功后，此时互斥锁被线程A独占，只要线程A没有释放手中的锁，线程B加锁就会失败，就会释放CPU给其他线程，线程B释放了CPU,线程B加锁的代码就会被阻塞。
	对于互斥锁加锁失败而造成的阻塞态，是由操作系统内核实现的。即互斥锁加锁失败，会从***用户态进入到内核态***，让内核切换线程，会有**两次线程上下文切换的成本**。==> 线程的上下文切换的是什么：当两个线程属于同一个进程，因为虚拟内存是共享的，所以切换时虚拟内存这些资源保持不动，只需要切换线程的私有数据、寄存器等不共享的数据。
	==🔴如果你确定被锁住的代码执行时间很短，就不应该用互斥锁，而应该用自旋锁。==
	
==🟡2、自旋锁(spin lock)==  即当获取不到锁时，线程就会一直while循环，不做任何事，这种 ***忙等待锁*** 被称为***自旋锁***。
	通过cpu提供的CAS函数（Compare And Swap），在用户态完成加锁和解锁过程，不会主动产生线程的上下文切换，所以相比互斥锁来说，会快一些 开销也会小。
	自旋锁是一种比较简单的锁，一直自旋，利用CPU周期，直到锁可用。
	
**当加锁失败时，==🟢互斥锁用线程切换==来应对，==🟡自旋锁则用忙等待==来应对。**

==3、读写锁==
适用于能明确区分读操作和写操作的场景
工作原理
	当**写锁**没有被线程持有，多个线程能并发的持有**读锁**，这大大提高了共享资源的访问效率，因为读锁是用于读取共享资源，所以多个线程同时持有读锁不会破坏共享资源的数据
	但一旦**写锁**被线程持有后，读线程的获取读锁的操作会被阻塞，而且其他线程获取写锁的操作也会被阻塞
所以 **写锁是独占锁，任何时刻只能有一个线程持有写锁**，类似互斥锁和自旋锁；而**读锁是共享锁，因为可以被多个线程同时持有**。
读写锁适用于**读多写少**的场景。
公平读写锁的比较简单的一种方式是：用队列把获取锁的线程排队，不管是写线程还是读线程都按照先进先出的原则加锁，这样读线程仍可并发，也不会出行饥饿现象。

4、==乐观锁悲观锁==
前面的***互斥锁、自旋锁、读写锁 都属于悲观锁***
==🟢悲观锁==认为**多线程同时修改共享资源的概率较高，于是很容易出现冲突，所以访问共享资源前，先要上锁**。
反之，若多线程同时修改共享资源的概率比较低，就采用乐观锁。
==🟢乐观锁==假定冲突的概率很低，***先修改完共享资源，再验证这段时间内有没有发生冲突***，若没有其他线程在修改资源，那么操作完成，如果发现其他线程已经修改过这个资源，就放弃本次操作。
	乐观锁全程没有加锁，所以也叫无锁编程
### （2）、unique_lock、共享锁、递归锁
#### unique_lock

| 类型                     | 角色      | 主要用途           |
| ---------------------- | ------- | -------------- |
| `std::mutex`           | 普通互斥量   | 保证同一时间只有一个线程持有 |
| `std::lock_guard`      | 锁管理器    | 作用域结束自动解锁      |
| `std::unique_lock`     | 灵活的锁管理器 | 支持手动释放、重新获取等   |
| `std::shared_mutex`    | 读写互斥量   | 允许共享读取、独占写入    |
| `std::shared_lock`     | 共享锁管理器  | 获取和释放共享所有权     |
| `std::recursive_mutex` | 可重入互斥量  | 允许同一个线程多次锁定    |

==unique_lock 和 lock_guard 有什么区别？==
```
std::mutex mtx;
int count = 0;

void work() {
    std::lock_guard<std::mutex> lock(mtx);
    ++count;
}
```

当 `lock` 创建时获取锁，离开作用域时自动释放锁。
如果换成：

```
void work() {
    std::unique_lock<std::mutex> lock(mtx);
    ++count;
}
```
基本效果一样。
那么为什么还要设计 `unique_lock`？

因为**它允许你在对象生命周期内灵活管理锁的持有状态。包括 `lock()`、`unlock()`、`owns_lock()`延迟加锁以及移动管理权等操作。**
最直观的区别是：
```
std::unique_lock<std::mutex> lock(mtx);

++count;       // 正在持有锁

lock.unlock(); // 主动释放锁

// 这里可以执行不需要锁的操作

lock.lock();   // 再次获取锁

++count;
```
而 `lock_guard` 没有提供这样的手动 `unlock()`、`lock()` 接口。

==为什么要提前解锁？==
这是工程中非常重要的一个问题。
假设一个函数需要：
1. 修改共享数据。
    
2. 执行一个耗时 2 秒的计算。
    
3. 再次修改共享数据。
![[Pasted image 20261025202026.png]]

==owns_lock() 到底判断什么？==
**当前这个 `unique_lock` 对象是否持有其关联互斥量的所有权。** 它不是全局检测某个互斥量是否被任意线程锁住。

==defer_lock：延迟加锁==
```
std::unique_lock<std::mutex> lock(mtx, std::defer_lock);
```
可以理解为：创建一个负责管理 `mtx` 的锁对象，但先不要获取锁。

==adopt_lock：接管已经获得的锁==
```
std::mutex mtx;

mtx.lock();

std::unique_lock<std::mutex> lock(
    mtx, std::adopt_lock
);
```
这里的 `adopt_lock` 是在告诉 `unique_lock`：

**当前线程已经持有这把锁，你直接接管后续解锁责任，不需要再调用一次 `lock()`。**

这里特别容易犯错：
```
std::unique_lock<std::mutex> lock(
    mtx, std::adopt_lock
);
```

**不能在当前线程尚未持有锁时这样使用**，否则违反前置条件，行为未定义。

另一个常见错误：
```
mtx.lock();

std::unique_lock<std::mutex> lock(
    mtx, std::adopt_lock
);

mtx.unlock();  // 错误的所有权管理方式
```
此时 `unique_lock` 仍认为自己持有锁，以后析构时还会尝试解锁。
所以，**采用 `adopt_lock` 后应让管理对象负责释放。**
#### 共享锁
==为什么多个线程可以同时读取？==
假设你在做一个 DNS 查询系统，内部保存：
```
www.baidu.com  ->  IP 地址 A
www.qq.com     ->  IP 地址 B
www.example.com -> IP 地址 C
```

现在有三个线程：
- 线程 A：查询 `www.baidu.com`。
    
- 线程 B：查询 `www.qq.com`。
    
- 线程 C：修改 `www.example.com` 的 IP。

问题来了：
线程 A 和 B 都只是读取数据，为什么不允许它们同时读取？
如果使用普通 `std::mutex`：

```
std::lock_guard<std::mutex> lock(mtx);
```

那么线程 A 持有锁时，线程 B 即使只读数据，也必须等待。
这种方式正确，但在读取远多于写入的场景中，可能限制并发能力。
于是我们引入读写锁。
![[Pasted image 20261025205418.png]]
**读读可以并发，读写互斥，写写互斥。**

==shared_mutex 和 shared_lock 如何配合？==
```

#include <iostream>
#include <thread>
#include <shared_mutex>
#include <mutex>
#include <map>
#include <string>

class DNSCache {
private:
    std::map<std::string, std::string> data;

    mutable std::shared_mutex mtx;

public:
    // 查询：共享锁
    std::string query(const std::string& name) const {
        std::shared_lock<std::shared_mutex> lock(mtx);

        auto it = data.find(name);

        if (it != data.end()) {
            return it->second;
        }

        return "";
    }

    // 修改：独占锁
    void update(
        const std::string& name,
        const std::string& ip
    ) {
        std::unique_lock<std::shared_mutex> lock(mtx);

        data[name] = ip;
    }
};

int main() {
    DNSCache cache;

    cache.update("example.com", "1.1.1.1");

    std::thread t1([&]() {
        std::cout << "Reader 1: "
                  << cache.query("example.com")
                  << "\n";
    });

    std::thread t2([&]() {
        std::cout << "Reader 2: "
                  << cache.query("example.com")
                  << "\n";
    });

    t1.join();
    t2.join();

    return 0;
}
```

读取数据：
```
std::shared_lock<std::shared_mutex> lock(mtx);
```

修改数据：
```
std::unique_lock<std::shared_mutex> lock(mtx);
```

注意！

共享锁和独占锁操作的是同一个 `shared_mutex`，区别在于如何获取它。

- `shared_lock`：以共享模式获取。
    
- `unique_lock`：以独占模式获取。

实际上，写入操作也可以这样实现：
```
std::lock_guard<std::shared_mutex> lock(mtx);
```
同样是独占模式。

==为什么成员变量前面有 mutable？==
```
mutable std::shared_mutex mtx;
```

因为我们的查询函数是：
```
std::string query(...) const
```

`const` 成员函数不应该修改对象在业务层面可观察的数据状态。

但是查询过程仍然需要对互斥量加锁，而加锁会改变互斥量的内部状态。

`mutable` 允许我们在 `const` 成员函数中管理这个同步对象。

你可以理解为：

> 读取函数没有修改 DNS 记录，但它需要改变锁的状态来保证读取安全。


#### 递归锁
==recursive_mutex——为什么能够重复加锁？==
```
std::mutex mtx;

void funcB() {
    std::lock_guard<std::mutex> lock(mtx);
    std::cout << "B\n";
}

void funcA() {
    std::lock_guard<std::mutex> lock(mtx);
    funcB();
}
```

调用：
```
funcA();
```
==会发生什么？==

执行顺序：
1. `funcA()` 获得 `mtx`。
    
2. `funcA()` 调用 `funcB()`。
    
3. `funcB()` 再次尝试获取同一个 `mtx`。
    
4. 但是当前线程已经持有这把锁。
    
对于普通 `std::mutex`，同一线程重复调用 `lock()` 违反标准要求，属于未定义行为。在常见实现中可能表现为卡死，但不能把“必然卡死”当作标准保证

==如何解决？==
同一个线程就可以重复获取这把锁。
你可以理解为互斥量内部需要记录当前线程重复锁定的次数。
例如：

|操作|持锁层数|
|---|---|
|第一次 `lock()`|1|
|第二次 `lock()`|2|
|第一次 `unlock()`|1|
|第二次 `unlock()`|0|

当对应次数的解锁全部完成后，这把锁才真正释放给其他线程
**`recursive_mutex` 只允许同一个线程重复锁定，不允许不同线程同时独占这把锁**



## 5、线程安全的单例模式演变
==首先一个问题：如何设计一个对象，保证无论多少个线程同时获取它，整个程序中都只有一个实例，而且这个实例已经正确初始化？==
### （1）单例模式到底是什么？
假设你正在开发一个 C++ 网络服务器。整个服务器需要一个日志管理器 `Logger`，负责把日志写入同一个文件。如果每个线程都创建自己的日志管理器：
```
Logger logger1;
Logger logger2;
Logger logger3;
```
就可能出现多个对象各自管理文件、缓冲区或状态的情况。这种设计并非一定错误，但有时我们希望整个系统都通过一个统一的管理对象访问这些资源。

单例模式（Singleton Pattern）就是一种实现方式。

它有两个核心目标：

1. **保证一个类在指定作用域内只有一个实例。**
2. **提供统一的访问入口。**

例如：
```
Logger& logger = Logger::GetInstance();
```
不管调用多少次，都返回同一个对象。

==单例模式的基本结构==：**多个线程通过同一个入口获得同一个实例**。
单例初始化线程安全 不等于单例内部所有函数成员都线程安全

|问题|需要解决什么|
|---|---|
|单例初始化安全|多线程同时调用时，只构造一个完整实例|
|单例操作安全|多线程同时使用实例时，共享数据仍然正确|
#### 局部静态变量
```
class Single {
private:
    Single() {}   // 构造函数是private,这意味着外部不能直接 Single s;

    Single(const Single&) = delete;  // 禁止复制，避免通过复制构造创建第二个实例
    Single& operator=(const Single&) = delete;

public:
    static Single& GetInstance() {
        static Single instance;  // 核心部分，static局部变量，它不会因为函数返回就销毁
        return instance;
    }
};
```
如果多个线程同时执行到同一个局部静态对象的初始化位置，只有一个线程负责初始化，其他线程会等待初始化完成。
#### 饿汉式与懒汉式到底有什么区别？

饿汉式（Eager Initialization）可以理解成，不管你现在用不用这个单例，先把它初始化好。
```
class HungrySingleton {
private:
    HungrySingleton() = default;

public:
    HungrySingleton(const HungrySingleton&) = delete;
    HungrySingleton& operator=(const HungrySingleton&) = delete;

    static HungrySingleton& GetInstance() {
        return instance;
    }

private:
    static HungrySingleton instance;
};

HungrySingleton HungrySingleton::instance{};
```
它不等到第一次调用 `GetInstance()` 才创建实例，而是在使用之前通过静态对象初始化机制完成初始化。

懒汉式（Lazy Initialization）则是： 第一次真正需要这个对象时，再初始化它。

例如：
```
static Single& GetInstance() {
    static Single instance;
    return instance;
}
```

**饿汉式和懒汉式只是初始化策略，不直接等于线程安全或不安全。** 是否安全取决于具体实现。

#### 为什么双重检查锁 DCL 容易出问题？
原文使用了这种结构：
```
static SinglePointer* GetInst() {
    if (single != nullptr) {
        return single;
    }

    s_mutex.lock();

    if (single != nullptr) {
        s_mutex.unlock();
        return single;
    }

    single = new SinglePointer();

    s_mutex.unlock();

    return single;
}
```
为什么有两次判断：```if (single != nullptr)```
**第一次判断：避免不必要的加锁**
如果单例已经存在，希望直接返回，不再获取互斥锁。

**第二次判断：防止重复初始化**
假设线程 A 和线程 B 第一次检查时，都发现实例为空。

线程 A 抢先获得锁，创建对象并释放锁。

线程 B 随后获得锁，如果不再次检查，就会创建第二个对象。

所以第二次检查是为了避免重复创建。

==存在问题：==
**第一处在锁外读取 `single`，第二处在锁内修改 `single`。**
两者并没有通过同一个同步机制建立正确的并发访问关系。于是可能发生：
- 线程 A 修改共享指针 `single`。
- 线程 B 在没有同步保护的情况下读取 `single`。
对于普通的非原子指针变量，这属于数据竞争，造成未定义行为。

==怎样正确解决？==
(方案 1) **C++11 局部静态变量**
```
static Single& GetInstance() {
    static Single instance;
    return instance;
}
```

(方案 2) **std::call_once**
```
std::call_once(flag, [] {
    // 初始化实例
});
```


#### std::call_once
**在多个线程之间协调，让一项初始化操作成功执行一次。**
`call_once` 保证的是初始化成功后只执行一次，而不是初始化函数无论成功失败都最多调用一次。
==与局部静态变量有什么区别？==
局部静态变量专门用于一个对象的生命周期和初始化管理。而 `call_once` 更灵活，可以保护任意一次性操作，例如：
- 初始化配置。
- 创建一个资源。
- 注册一组回调。
- 初始化第三方库。
- 构建缓存索引。

所以 `call_once` 不一定只能用于单例。


## 6、条件变量
==为什么需要条件变量？==
看一个简单需求，若有两个线程A、B，其中A只输出1，B只输出2，如果我们想输出这样的结果121212121，即让线程A、B严格的交替执行。
如果我们用锁会有什么问题呢，如果此时 线程A在工作，但是轮到B了，那么线程A该怎么办呢？
有两个方案：
首先，***让A不断检查，即忙等待**。这样线程 A 就会不停地：
获取锁 → 检查条件 → 释放锁 → 再次获取锁。即使没有轮到自己，仍然在不断运行，这样会造成资源浪费。
***第二个方案是，检查失败就sleep***，这样的确减少了频繁的检查，但是会有什么后果呢？
假设线程A在第0ms发现没有轮到自己，然后sleep500ms，但是在第10ms的时候线程B完成工作了，轮到线程A了，然而A仍在sleep，这会造成处理不及时。

我们真正希望的是：
**线程 A 发现现在轮不到自己，就暂停等待。线程 B 完成工作后，主动通知线程 A。**
这就是==条件变量的基本思想。==

### 条件变量究竟是什么？
`mutex` 解决的是：
> 现在能不能由我独占访问这份共享数据？

`condition_variable` 解决的是：
> 我需要的条件还没有满足，能不能先等待，等状态变化时再尝试继续工作？

条件变量通常需要配合互斥锁使用，而不是代替互斥锁。

![[Pasted image 20261027211231.png]]

先认识三个核心 API
```
std::condition_variable cv;
```
这是条件变量对象。

```
cv.wait(lock, predicate);
```
它会检查条件。如果条件不满足，线程释放锁并等待；条件满足后才能继续向下执行。**其中`wait(lock, predicate)` 的语义等价于不断检查谓词，当条件不满足时调用 `wait(lock)`。后者会原子地释放互斥锁并进入等待，在被唤醒后重新获取锁**  所以wait一个核心能力**等待期间释放锁，恢复执行前重新获取锁。**
==为什么 wait 一定要检查条件？==
原因有两个。
第一：虚假唤醒（Spurious Wakeup）。
线程有可能在没有收到明确通知的情况下被唤醒。这是条件变量允许的行为。

第二：收到通知，并不意味着条件仍然满足。
比如队列中有一条消息，两个消费者都在等待。
生产者放入消息并唤醒消费者；一个消费者先拿到锁、取走消息，另一个消费者即使随后被唤醒，也不能假设队列非空。
因此，必须重新检查共享状态。

带条件的等待：
```
cv.wait(lock, [] {
    return !queue.empty();
});
```
逻辑相当于：
```
while (queue.empty()) {
    cv.wait(lock);
}
```
注意是 `while`，不是单纯的 `if`。
**条件变量本身不保存“通知次数”。真正决定是否继续工作的是共享状态，通知只是提醒线程去检查它。** 如果生产者先把元素放进队列并通知，消费者之后才调用 `wait(lock, predicate)`，也不会因为错过通知就一直睡下去，因为它会先检查队列，发现不为空就直接继续。

```
cv.notify_one();
```
通知一个等待在这个条件变量上的线程，让它有机会重新检查条件。

还有：
```
cv.notify_all();
```

通知所有等待在这个条件变量上的线程。

注意：**`notify_one()` 不保证被唤醒的线程立刻执行，也不保证它一定能通过条件检查**。

==线程安全队列==
`std::queue` 默认不是线程安全的。假设生产者执行`queue.push(100);` 消费者同时执行 `queue.pop();` 如果没有同步保护，就会产生问题。
==队列为空怎么办？==
假设消费者调用`queue.pop();`，但此时队列没有任何元素。不能直接调用 `front()` 或 `pop()`，因为它们要求队列非空。你可能想到先判断：
```
if (!queue.empty()) {
    queue.pop();
}
```
可是在多线程环境下，即使 `empty()` 和 `pop()` 各自内部都加了锁，这段组合操作仍然可能不安全。两个消费者同时取一个元素

|   |   |   |
|---|---|---|
|时刻|消费者 A|消费者 B|
|①|`empty()` 返回 false|—|
|②|—|`empty()` 返回 false|
|③|执行 pop，取走唯一元素|—|
|④|—|继续 pop，但队列已经空了|

问题：检查和取出之间存在时间窗口，队列状态可能已经改变。
这类问题叫作 ==🔵检查与使用之间的竞争（Time-of-check to time-of-use，TOCTOU）==

==线程安全队列的三个核心操作==

==🟢push：放入数据==
```
void push(T value) {
    {
        std::lock_guard<std::mutex> lock(mtx);
        data_queue.push(std::move(value));
    }

    data_cond.notify_one();
}
```

执行流程是：
获取锁 → 放入元素 → 释放锁 → 通知一个等待的消费者。
为什么需要通知？
因为可能有一个消费者正在等待队列变成非空。

==🟢wait_and_pop：没有数据就等待==
```
void wait_and_pop(T& value) {
    std::unique_lock<std::mutex> lock(mtx);  // 获取队列的互斥锁。

    data_cond.wait(lock, [this] {   // 检查队列是否为空。为空就释放锁并等待。队列非空才可以继续。
        return !data_queue.empty();
    });

    value = std::move(data_queue.front()); //把队首元素取出来，然后删除队首元素。
    data_queue.pop();
}
```

==🟢try_pop：没有数据立即返回==
```
bool try_pop(T& value) {
    std::lock_guard<std::mutex> lock(mtx);

    if (data_queue.empty()) {
        return false;
    }

    value = std::move(data_queue.front());
    data_queue.pop();

    return true;
}
```
`ry_pop()` 仍然需要短暂获取互斥锁；所谓“立即返回”是指它不会为了等队列中出现元素而阻塞，不代表获取锁绝对不需要等待。

## 7、future, promise以及async

假设你去餐厅点餐：

| C++ 工具               | 餐厅里的角色   | 作用                |
| -------------------- | -------- | ----------------- |
| `std::thread`        | 厨师       | 真正执行任务            |
| `std::async`         | 一站式下单    | 自动安排任务，并给你取餐凭证    |
| `std::promise`       | 出餐口      | 生产者放入结果或异常        |
| `std::future`        | 取餐票      | 消费者等待并取走结果        |
| `std::packaged_task` | 标准化任务包裹  | 把任务包装好，交给线程或线程池执行 |
| `std::shared_future` | 可复制的取餐凭证 | 多个消费者都能读取同一结果     |
**`future` 不是线程，`promise` 也不是线程。它们负责结果的传递和同步，而不是决定代码在哪个线程执行。**
![[Pasted image 20261029190309.png]]

### 1. std::async：把一个函数交给异步任务机制

```cpp
#include <chrono>
#include <future>
#include <iostream>
#include <thread>

int queryData() {
    std::this_thread::sleep_for(std::chrono::milliseconds(200));
    return 42;
}

int main() {
    // 下单：异步执行任务，并拿到“取餐票”
    std::future<int> result =
        std::async(std::launch::async, queryData);

    // 不需要一直盯着厨房，主线程可以继续工作
    std::cout << "主线程：继续做别的事\n";

    // 取餐：如果没做好就等待，做好了就取走结果
    std::cout << "异步结果：" << result.get() << '\n';
}
```

输出
```text
主线程：继续做别的事
异步结果：42
```

这里发生了三件事：
1. `queryData` 异步执行。
    
2. `std::async` 返回一个 `std::future<int>`。
    
3. `get()` 等待任务完成，然后取走返回值。
    
==`get()` 阻塞是什么意思？==
假设你调用 `get()` 时任务还没完成，当前线程就先等待。

它不是不停地问“好了吗？好了吗？”，而更像是：
> “餐还没好，你先在一旁等着，好了再叫你。”
所以阻塞本身不是错误，**在错误的位置阻塞才是问题**。例如在服务器主循环里随意 `get()`，可能把后续请求全部卡住。

```
#include <chrono>
#include <future>
#include <iostream>
#include <thread>

using namespace std::chrono_literals;

int calculate(int x) {
    std::this_thread::sleep_for(2s);
    return x * x;
}

int main() {
    auto start = std::chrono::steady_clock::now();

    auto f1 = std::async(std::launch::async, calculate, 3);
    auto f2 = std::async(std::launch::async, calculate, 4);

    std::cout << "Main thread is working...\n";

    int a = f1.get();
    int b = f2.get();

    auto elapsed = std::chrono::duration<double>(
        std::chrono::steady_clock::now() - start
    ).count();

    std::cout << "Result: " << a + b << '\n';
    std::cout << "Elapsed: " << elapsed << "s\n";
}
```
输出：
```
➜  cpplearn g++ -std=c++17 -O2 -pthread asy.cpp -o demo
./demo
Main thread is working...
Result: 25
Elapsed: 2.00297s
```
两个任务都各自等待约 2 秒，但在有足够执行资源的正常情况下，程序整体会在 约 2 秒而不是 4 秒 内完成。
为什么？
![[Pasted image 20261029195333.png]]
关键不在于 `get()` 有多快，而在于 两个任务已经提前启动。
如果你这样写：
```
int a = std::async(
    std::launch::async, calculate, 3
).get();

int b = std::async(
    std::launch::async, calculate, 4
).get();
```
输出：
```
➜  cpplearn g++ -std=c++17 -O2 -pthread asy.cpp -o demo
./demo
Main thread is working...
Result: 25
Elapsed: 4.00415s
```
主线程第一次 `get()` 就等待任务完成，随后才启动第二个任务。这样就失去了两个任务重叠执行的机会。
这引出一个重要原则：
**尽量先提交可以并发的任务，再统一收集结果。**

### 2. 理解 async 的三种启动策略
| 策略                      | 行为                                  | 适用情况         |
| ----------------------- | ----------------------------------- | ------------ |
| `std::launch::async`    | 在不同线程异步执行                           | 明确需要并发       |
| `std::launch::deferred` | 延迟到首次 `get()` 或 `wait()` 时，在调用者线程执行 | 懒计算          |
| 默认策略                    | 允许实现从 async 和 deferred 中选择          | 不要求一定在另一线程执行 |

注意：**`deferred` 并不是“稍晚一点创建线程”，而是到真正需要结果时，才在调用 `get()` 或 `wait()` 的线程上执行任务。**
**`std::async` 默认启动策略不保证立即创建异步任务，可能延迟到 `get()` 或 `wait()` 时执行；需要明确的异步行为时，应显式指定 `std::launch::async`。**

### 3、future 的 get、wait、wait_for 有什么区别？

|方法|是否可能阻塞|是否取出结果|是否消耗 future|
|---|---|---|---|
|`get()`|是|是，也可能重新抛出异常|是|
|`wait()`|是|否|否|
|`wait_for(duration)`|最多尝试等待指定时长（实际可能略长）|否，返回状态|否|
**get() 只能调用一次**，`get()` 取得结果后，当前 `std::future` 不再关联那个共享状态。因此，再调用一次 `get()` 不是合法用法。***`valid()` 可以用来检查它当前是否还关联着共享状态***

**wait_for() 有三种状态**
```
auto status = fut.wait_for(std::chrono::milliseconds(100));

switch (status) {
case std::future_status::ready:
    std::cout << "结果已经就绪\n";
    break;

case std::future_status::timeout:
    std::cout << "等待超时\n";
    break;

case std::future_status::deferred:
    std::cout << "任务尚未开始，等待按需执行\n";
    break;
}
```
**等待超时不代表任务被取消**。 任务可能仍在执行。
`wait_for()` 也不会主动执行 deferred 任务，它会直接返回 `deferred`

### 4、promise：让一个线程主动把结果交给另一个线程

现在考虑另一个问题：
已经使用``std::thread``创建了线程，希望它执行到某个位置时，把计算结果给主线程。
此时不需要``async``替你启动线程，而是需要一个**明确的结果传递机制**。
于是``std::promise``
```
#include <future>
#include <iostream>
#include <thread>
#include <utility>

void worker(std::promise<int> p) {
    int result = 10 + 20;
    p.set_value(result);
}

int main() {
    std::promise<int> p;   // 创建结果的生产者端。
    std::future<int> fut = p.get_future();  // 获得消费者端

    std::thread t(worker, std::move(p));  // 把生产者对象的所有权转移给线程执行的函数。

    std::cout << "Result: " << fut.get() << '\n';

    t.join();
}
```
==为什么必须 std::move(p)？==
因为 `std::promise` 不可复制，只能移动。它是拥有共享状态生产者端的对象，不应该随意复制出多个独立的生产者。
这里 `std::move()` 本身并不执行移动，它使对象能够被后续的移动构造操作接管。

**如果生产者在没有提供值或异常的情况下销毁它所关联的尚未就绪的共享状态，会出现 `broken_promise`。**
**promise 不仅传递数值，还能传递失败**

- `get_future()` 对同一个 `promise` 只能正常调用一次。
- 同一个结果通常只能 `set_value()` 一次。
- 如果 `promise` 被销毁时既没有设置值，也没有设置异常，等待它的 `future.get()` 会得到 `std::future_error`，常见错误原因是 `broken_promise`。

### 5、packaged_task：把一个函数包装成“能够交付结果的任务”
假设你有一个函数：
```
int add(int a, int b) {
    return a + b;
}
```

`std::packaged_task` 可以将它包装起来，并自动管理返回值或异常。

```
#include <future>
#include <iostream>
#include <thread>
#include <utility>

int main() {
    std::packaged_task<int(int, int)> task(
        [](int a, int b) {
            return a + b;
        }
    );

    auto fut = task.get_future();

    std::thread t(std::move(task), 10, 20);

    int result = fut.get();
    t.join();

    std::cout << "Result: " << result << '\n';
}
```
对比一下：
- `promise`：你自己决定什么时候 `set_value()` 或 `set_exception()`。
- `packaged_task`：你提供一个函数，调用包装后的任务时，它自动保存返回值或异常。
- `async`：它进一步负责安排任务执行并返回 `future`。
因此三者有不同程度的控制权。

![[Pasted image 20261029204142.png]]

### 6、shared_future

普通的``future``有个限制，它是移动专用，``get()``只能消费一次。
假设有三个工作线程，都需要等待系统初始化完成。这时如果只使用 `std::future`，就很难让三个线程各自独立获取同一结果。

- `future` 更像一张只能消费一次的凭证。
- `shared_future` 更像同一份结果的多个只读访问凭证。

如果多个线程都需要读取同一个初始化结果，可以使用：
```cpp
std::shared_future<int> shared = future.share();
```
然后给每个线程一个独立副本：
```cpp
auto copy1 = shared;
auto copy2 = shared;

std::thread t1([copy1] {
    std::cout << copy1.get() << '\n';
});

std::thread t2([copy2] {
    std::cout << copy2.get() << '\n';
});
```

关键点：
> 多个 `shared_future` 副本可以共享同一个结果，但应尽量让每个线程使用自己的对象副本，而不是并发操作同一个对象。

典型场景包括：
- 多个模块等待同一份配置加载完成。
    
- 多个任务等待同一个初始化结果。
    
- 多个消费者等待同一批基础数据。


## 8、线程池

**线程池不是一种新的线程，而是一套管理、复用和调度线程的机制。**
它的意义不只是“让程序运行得更快”，更重要的是让程序在面对大量任务时，能够高效、稳定、可控地利用计算资源。
### （1）什么是线程池
![[Pasted image 20261029225103.png]]
线程池通常包含三个核心部分：
- 工作线程（Worker Threads）：真正执行任务的线程。
    
- 任务队列（Task Queue）：保存还没有开始执行的任务。
    
- 调度与同步机制：协调线程取任务、等待新任务以及关闭线程池。

**线程池的核心目标不是让单个任务最快，而是在有限资源下维持系统整体效率和稳定性**

它主要带来四个好处：

|能力|对程序的价值|
|---|---|
|线程复用|减少反复创建和回收线程的开销|
|并发控制|限制同时执行的任务数量|
|任务调度|统一管理待执行的工作|
|生命周期管理|统一启动、停止和回收工作线程|

这里还要纠正一个常见误解：线程池的线程不是越多越好。
对于真正占用 CPU 的计算任务，线程过多往往无法提高速度，甚至可能变慢。对于大量阻塞等待的任务，可以考虑不同的线程配置，或者使用事件驱动的异步 I/O。

**线程池不仅是执行任务的工具，也是隔离工作负载、管理资源和控制延迟的工具。**


## 9、原子操作与内存模型

**`std::atomic` 负责“安全地读写一个共享变量”，内存顺序负责“其他变量什么时候能被别的线程看见”。**
### （1）什么是原子操作
一个操作要么完整执行，要么没有执行，其他线程看不到执行到一半的中间状态。
std::atomic 的使用，定义原子变量：
```
std::atomic<int> counter{0};
```

|操作|含义|
|---|---|
|`counter.load()`|原子读取|
|`counter.store(10)`|原子写入|
|`counter.fetch_add(1)`|原子加法，返回旧值|

==原子操作是不是一定比 mutex 快？==

不一定。
原子操作通常比互斥锁更轻量，但不能简单理解为：atomic 一定比 mutex 快
原因包括：
- CPU 架构不同，原子指令实现不同。
    
- 高并发下多个 CPU 核心争夺同一个变量，也会产生缓存一致性开销。
    
- 某些复杂类型的原子操作可能通过内部锁实现。
    
- 原子操作无法直接保护复杂的数据结构。

==volatile==
`volatile` 主要告诉编译器：
> 对这个变量的访问具有特殊意义，不要随意消除或合并这些访问。

常见用途包括：
- 某些内存映射硬件寄存器。
    
- 特殊嵌入式系统场景。
    
- 与硬件或外部执行环境交互的特定场景。

但是它不保证：
- 操作原子性。
    
- 多线程同步。
    
- 线程之间的内存可见性。
    
- happens-before 关系。

### （2）什么是 C++ 内存模型

你写的 C++ 代码执行顺序，不一定等于 CPU 最终执行指令的顺序。
**C++ 内存模型的作用，就是规定多线程访问共享内存时，哪些行为允许发生，哪些行为不允许发生，以及开发者如何建立同步关系。**

==happens-before==
**先行发生关系。** 它不是简单的物理时间先后关系。
它表示 C++ 内存模型规定的操作之间的一种顺序关系。
如果操作 A happens-before 操作 B，那么 A 的相关效果必须对 B 可见。

==C++ 六种内存顺序到底是什么==
先看一下 C++11 提供的六种内存顺序：

| 内存顺序      | 中文理解    | 主要作用          |
| --------- | ------- | ------------- |
| `relaxed` | 宽松顺序    | 只保证原子性        |
| `consume` | 消费顺序    | 基于依赖关系同步      |
| `acquire` | 获取顺序    | 获取其他线程发布的数据   |
| `release` | 释放顺序    | 发布当前线程之前的写入   |
| `acq_rel` | 获取 + 释放 | 同时具备两者特性      |
| `seq_cst` | 顺序一致    | 提供最强的原子操作顺序保证 |
#### 1、relaxed：宽松内存顺序
```cpp
	std::atomic<int>counter{0};
	void work(){counter.fetch_add(1,std::memory_order_relaxed);}
```
**只要求这个变量的操作是原子的**，至于它其他变量之间的顺序关系，不额外要求。
relaxed不是不安全，它保证原子读写、原子加减、同一个原子变量存在一个所有线程都认可的修改顺序
适合场景：服务器，统计访问次数。
- 单纯统计次数；
- 只关心原子变量自身，不利用它发布其他数据。
**relaxed = 只保证原子性，不负责线程间的数据发布与同步。**

##### 2、 release：释放操作，发布之前的成果
比如一个生产者消费者模型，其中生产者
```cpp
data = 100;
ready.store(true,std::memory_order_release);
```
我准备发布数据了，**在发布之前的==🔵写==操作**，必须按照内存模型的规则先于这个发布操作。
主要用于发布数据。
注意，release 并不意味着其他线程立即就能看到数据。还需要消费者正确地配合 acquire。

##### 3、acquire：获取操作，获取别人发布的成果
消费者
```cpp
while(!ready.load(std::memory_order_acquire)){
}
//读数据
```
我已经获取到了生产者发布的信号，现在我要安全地读取它发布之前准备的数据。
当消费者的 acquire load 读取到了生产者 release store 写入的 `true` 时，两者建立同步关系

**原子变量不仅可以用于计数，还可以作为线程之间传递信号的工具。**

#### 4、 acq_rel：同时获取和释放
```
acquire + release
```
线程 A  →  线程 B  →  线程 C
它可以同时建立向前获取和向后发布的同步约束。

#### 5、 seq_cst：顺序一致性
**它提供最强的内存顺序保证。**
所有使用 seq_cst 的原子操作，都可以放进一个所有线程共同认可的全局顺序中，并且这个顺序符合每个线程自身的程序顺序。

#### 6、 consume：消费顺序
它与 acquire 有一点不同。
consume 主要关注数据依赖关系。
例如：
```
std::atomic<int*> ptr{nullptr};
```

一个线程发布指针，另一个线程读取指针，然后通过指针访问数据。
理论上，consume 只需要保证依赖于这个指针的后续操作能够观察到发布的数据。
但是实际编译器通常会把 consume 按 acquire 实现。


### （3） CAS
`compare_exchange_weak` 和 `compare_exchange_strong`
CAS 的思想是：
> 我认为变量的当前值是 `expected`。如果确实如此，就把它改成 `desired`；否则不修改，并告诉我真正的当前值。

假设一个共享变量：
```cpp
int state = 0;
```

我们希望把它从：

```
0 → 1
```

但是只有当它当前确实等于 0 时才能修改。

普通代码：

```cpp
if (state == 0) {
    state = 1;
}
```

存在问题。
两个线程可能同时读取到 0，然后都执行赋值。
CAS 可以将比较和修改合并为一个原子操作。

|比较|weak|strong|
|---|---|---|
|比较失败|可能是真的不匹配|一定是真实不匹配|
|虚假失败|允许|不允许|
|性能|某些平台可能更适合|某些平台可能稍有额外开销|
|常见用途|CAS 循环|不希望虚假失败的场景|
`compare_exchange_weak` 允许出现**虚假失败**：
> 即使当前值确实等于 `expected`，也可能不修改并返回 `false`。


## 10、栅栏
### 1、Barrier：让一组线程在指定的同步点汇合。
- `mutex` 解决：**多个线程不能同时进入某个临界区。**
- `atomic` 解决：**某个操作需要不可分割地完成。**
- `barrier` 解决：**多个线程必须全部完成当前阶段，才能进入下一阶段。**

 **Barrier 保证没有线程能够在其他参与线程尚未完成当前阶段时，提前通过这一轮同步点。**
### 2、C++20 的 std::barrier 怎么使用？

最基本的使用方法：
```cpp
std::barrier sync_point(3);
```

这里的 `3` 表示每一轮栅栏需要三个到达事件；在常规用法中，就是三个参与线程各到达一次。
线程到达同步点时，调用：

```cpp
sync_point.arrive_and_wait();
```

它会完成两件事：
1. 将当前轮次的到达计数减一。
2. 等待这一轮所有参与者到达、阶段完成后才返回。

最后一个到达的线程通常不需要等待其他线程，因为这一轮的到达条件已经满足。标准还规定了阶段完成步骤和相关同步语义。

最简单的完整程序
```cpp
#include <barrier>
#include <iostream>
#include <thread>

int main() {
    std::barrier sync_point(3);

    auto work = [&](int id) {
        std::cout << "线程 " << id
                  << " 完成第一阶段\n";

        sync_point.arrive_and_wait();

        std::cout << "线程 " << id
                  << " 开始第二阶段\n";
    };

    std::thread t1(work, 1);
    std::thread t2(work, 2);
    std::thread t3(work, 3);

    t1.join();
    t2.join();
    t3.join();
}
```

可能输出：

```
线程 1 完成第一阶段
线程 3 完成第一阶段
线程 2 完成第一阶段
线程 2 开始第二阶段
线程 1 开始第二阶段
线程 3 开始第二阶段
```
你需要注意两件事。
**第一：三个线程完成第一阶段的输出顺序不确定。**
线程调度由操作系统决定。
**第二：三个线程都必须到达 barrier，才可能开始第二阶段。**
但 barrier 不保证第二阶段中哪个线程先执行。

### 3、内存栅栏（memory fence）

#### 它和 `std::barrier` 不是同一个东西。
`std::barrier` 是线程协调工具，要求一定数量的参与者在阶段边界汇合。
`std::atomic_thread_fence` 是内存顺序工具，约束内存操作的排序与同步关系；它不会等待其他线程到达。

==用生活中的例子理解==
`std::barrier` 就像团队开会。三个员工必须全部完成当前任务，才能一起进入下一阶段。

`std::atomic_thread_fence` 更像是规定发布资料和阅读资料的顺序。
员工 A 必须先准备数据，再发出通知；员工 B 必须先确认通知，再读取数据。
内存栅栏不会让 A 停下来等 B，也不会让 B 自动等待 A。
它只提供内存操作的顺序与同步规则。要实现线程间的同步，还必须与适当的原子操作配合。

#### Release Fence

```
std::atomic_thread_fence(
    std::memory_order_release); // 2
```
这是 Release Fence（释放栅栏）。
可以将它理解为一道发布边界：
> 我在栅栏前已经准备好的数据，需要通过栅栏后满足条件的原子发布操作，传递给正确接收通知的线程。

#### Acquire Fence
```
std::atomic_thread_fence(
    std::memory_order_acquire); // 5
```
这是 Acquire Fence（获取栅栏）。
可以理解成：
> 我已经观察到了发布通知。现在通过获取栅栏，建立接收边界，使后续读取能够获得相应发布操作之前的数据。

```cpp
std::atomic<bool> x{false};
std::atomic<bool> y{false};
std::atomic<int> z{0};

// 线程 A：发布数据
void write_x_then_y_fence()
{
    x.store(true, std::memory_order_relaxed);   // 1

    std::atomic_thread_fence(
        std::memory_order_release);             // 2

    y.store(true, std::memory_order_relaxed);   // 3
}

// 线程 B：接收数据
void read_y_then_x_fence()
{
    while (!y.load(std::memory_order_relaxed)) { // 4
    }

    std::atomic_thread_fence(
        std::memory_order_acquire);              // 5

    if (x.load(std::memory_order_relaxed)) {      // 6
        ++z;
    }
}
```
![[Pasted image 20261106090528.png]]

第一条：③ 和 ④ 是 reads-from，④ 读取到了③写入的值，即一次读取获得了某次写入的值。
第二条：② 和 ⑤ 是 synchronizes-with
第三条：① happens-before ⑥。