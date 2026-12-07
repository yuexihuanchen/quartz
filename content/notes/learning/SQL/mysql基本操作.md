## 一、**命令分类总览**

|分类|主要内容|优先级|
|---|---|---|
|1. 连接与退出|登录、切换数据库|P0|
|2. 数据库操作|创建、查看、删除数据库|P0|
|3. 表结构操作|创建、修改、删除表|P0|
|4. 数据类型与约束|INT、VARCHAR、主键等|P0|
|5. 数据增删改查|INSERT、UPDATE、DELETE、SELECT|P0|
|6. 条件查询|WHERE、LIKE、IN、LIMIT|P0|
|7. 排序与聚合|ORDER BY、GROUP BY、HAVING|P0|
|8. 多表查询|JOIN、UNION、子查询|P0|
|9. 函数|字符串、日期、数值、空值处理|P0|
|10. 索引|CREATE INDEX、DROP INDEX|P0|
|11. 事务|BEGIN、COMMIT、ROLLBACK|P0|
|12. 用户与权限|CREATE USER、GRANT|P1|
|13. 视图与临时表|VIEW、TEMPORARY TABLE|P1|
|14. 性能分析|EXPLAIN、SHOW STATUS|P1|
|15. 数据导入导出|mysqldump、LOAD DATA|P1|
## 二 命令
### 1、**连接 MySQL 数据库**
首先区分：以下是 Windows PowerShell、Linux 终端中执行的命令，不是 SQL 语句。
#### **1. 登录数据库**
```
mysql -u root -p
```
指定主机和端口：
```
mysql -h 127.0.0.1 -P 3306 -u root -p
```
|`-h`|主机地址|
|`-P`|端口|
|`-u`|用户名|
|`-p`|提示输入密码|
|`-D`|指定登录后使用的数据库|
#### **2. 退出数据库**
```
exit;
```
或者：
```
quit;
```
#### **3. 查看数据库连接状态**
```
status;
```

#### **4. 查看 MySQL 版本**
```
SELECT VERSION();
```

#### **5. 查看当前登录用户**
```
SELECT USER();
```
```
SELECT CURRENT_USER();
```

二者有区别：`USER()` 表示客户端连接时使用的身份，`CURRENT_USER()` 表示服务器权限检查使用的账户。

### **2. 数据库操作（Database）**
| 命令                         | 作用        |
| -------------------------- | --------- |
| `SHOW DATABASES;`          | 查看所有数据库   |
| `CREATE DATABASE db;`      | 创建数据库     |
| `USE db;`                  | 使用数据库     |
| `SELECT DATABASE();`       | 查看当前数据库   |
| `DROP DATABASE db;`        | 删除数据库     |
| `SHOW CREATE DATABASE db;` | 查看数据库创建语句 |
注意：`DROP DATABASE` 会删除数据库及其中的表和数据，不能随意执行。

### **3. 表结构操作（DDL）**
DDL：Data Definition Language，数据定义语言。主要负责创建、修改、删除数据库对象。
#### **3.1 创建表 CREATE TABLE**
```
CREATE TABLE 表名 (
    字段名 数据类型 约束,
    字段名 数据类型 约束,
    ...
);
```
例如：
```
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL,
    age INT,
    email VARCHAR(100) UNIQUE,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);
```
#### **3.2 查看表**
```
-- 查看当前数据库所有表
SHOW TABLES;

-- 查看表结构
DESC users;

-- 另一种写法
DESCRIBE users;

-- 查看完整建表语句
SHOW CREATE TABLE users;

-- 查看表中的字段
SHOW COLUMNS FROM users;

-- 查看表索引
SHOW INDEX FROM users;
```
#### **3.3 修改表 ALTER TABLE**

|命令|作用|
|---|---|
|`ADD COLUMN`|添加字段|
|`DROP COLUMN`|删除字段|
|`MODIFY COLUMN`|修改字段的数据类型或属性|
|`CHANGE COLUMN`|修改字段名称及定义|
|`RENAME COLUMN`|修改字段名称|
|`RENAME TO`|修改表名|

**示例：**
```
-- 添加字段
ALTER TABLE users
ADD COLUMN phone VARCHAR(20);

-- 删除字段
ALTER TABLE users
DROP COLUMN phone;

-- 修改字段类型
ALTER TABLE users
MODIFY COLUMN age BIGINT;

-- 修改字段名称和类型
ALTER TABLE users
CHANGE COLUMN username name VARCHAR(100);

-- 只修改字段名称
ALTER TABLE users
RENAME COLUMN name TO username;

-- 修改表名
ALTER TABLE users
RENAME TO user_info;
```

#### **3.4 删除表**
```
-- 删除表结构和数据
DROP TABLE users;

-- 如果存在则删除
DROP TABLE IF EXISTS users;

-- 仅清空表数据，保留表结构
TRUNCATE TABLE users;
```

这三个命令一定要区分：

|命令|删除数据|删除表结构|可回滚|
|---|---|---|---|
|DELETE|是|否|InnoDB 事务中可以|
|TRUNCATE|是|否|不能通过普通事务回滚|
|DROP|是|是|不能通过普通事务回滚|

`TRUNCATE` 通常还会重置自增计数器。它和 `DELETE` 的底层执行方式也不同。
### **4. 数据类型与约束**
这是建表必须掌握的知识。

#### **4.1 常见数据类型**

|类型|说明|示例|
|---|---|---|
|INT|整数|18|
|BIGINT|大整数|用户 ID|
|FLOAT|单精度浮点数|3.14|
|DOUBLE|双精度浮点数|3.1415926|
|DECIMAL(10,2)|精确小数|199.99|
|CHAR(10)|定长字符串|固定编码|
|VARCHAR(100)|变长字符串|用户名|
|TEXT|长文本|文章内容|
|DATE|日期|2026-11-28|
|TIME|时间|12:30:00|
|DATETIME|日期和时间|2026-11-28 12:30:00|
|TIMESTAMP|时间戳类型|创建时间|
|JSON|JSON 数据|配置数据|
|BLOB|二进制数据|二进制内容|

注意：金额等需要精确计算的数据，通常优先使用 `DECIMAL`，不要直接使用 `FLOAT`。

#### **4.2 常见约束**

|约束|作用|
|---|---|
|PRIMARY KEY|主键，唯一且非空|
|NOT NULL|不允许为空|
|UNIQUE|唯一约束|
|DEFAULT|默认值|
|AUTO_INCREMENT|自动递增|
|FOREIGN KEY|外键|
|CHECK|检查约束|
### **5. 数据增删改查（DML + DQL）**
#### **5.1 INSERT：插入数据**

**插入一条数据：**
```
INSERT INTO users (username, age, email)
VALUES ('Tom', 20, 'tom@example.com');
```

**插入多条数据：**
```
INSERT INTO users (username, age, email)
VALUES
('Tom', 20, 'tom@example.com'),
('Jack', 22, 'jack@example.com'),
('Lucy', 21, 'lucy@example.com');
```

**插入指定字段：**
```
INSERT INTO users (username, age)
VALUES ('Mike', 25);
```

**从另一张表复制数据：**
```
INSERT INTO users_backup (username, age)
SELECT username, age
FROM users;
```

**主键冲突时更新数据：**
```
INSERT INTO users (id, username, age)
VALUES (1, 'Tom', 22)
ON DUPLICATE KEY UPDATE
age = VALUES(age);
```

`VALUES()` 在较新 MySQL 版本中已被标记为弃用，实际项目可使用新行别名语法。

#### **5.2 UPDATE：修改数据**
```
-- 修改一条数据
UPDATE users
SET age = 23
WHERE id = 1;

-- 同时修改多个字段
UPDATE users
SET age = 24,
    username = 'Tommy'
WHERE id = 1;

-- 修改所有数据
UPDATE users
SET status = 1;
```
特别注意

```
UPDATE users SET age = 18;
```

没有 `WHERE` 会修改整张表的所有记录。

#### **5.3 DELETE：删除数据**

```
-- 删除指定数据
DELETE FROM users
WHERE id = 1;

-- 删除年龄小于18岁的用户
DELETE FROM users
WHERE age < 18;

-- 删除全部数据
DELETE FROM users;
```

记住：

```
DELETE FROM 表名 WHERE 条件;
```

在正式操作前，先使用相同的 `WHERE` 条件执行 `SELECT`，确认影响范围。

#### **5.4 SELECT：查询数据**

```
-- 查询所有字段
SELECT * FROM users;

-- 查询指定字段
SELECT username, age
FROM users;

-- 设置别名
SELECT username AS name, age AS user_age
FROM users;

-- 去重
SELECT DISTINCT age
FROM users;

-- 查询前5条
SELECT *
FROM users
LIMIT 5;
```

### **6. 条件查询 WHERE**
#### **6.1 比较运算符**

|运算符|意思|
|---|---|
|`=`|等于|
|`!=`、`<>`|不等于|
|`>`|大于|
|`<`|小于|
|`>=`|大于等于|
|`<=`|小于等于|

```
SELECT * FROM users WHERE age = 20;

SELECT * FROM users WHERE age != 20;

SELECT * FROM users WHERE age > 18;

SELECT * FROM users WHERE age <= 30;
```

#### **6.2 逻辑运算符**

|运算符|意思|
|---|---|
|AND|并且|
|OR|或者|
|NOT|取反|

```
-- 年龄大于18并且小于30
SELECT *
FROM users
WHERE age > 18 AND age < 30;

-- 年龄为18或20
SELECT *
FROM users
WHERE age = 18 OR age = 20;

-- 排除年龄为18的用户
SELECT *
FROM users
WHERE NOT age = 18;
```

#### **6.3 范围查询 BETWEEN**

```
-- 查询18到30岁的用户（包含两端）
SELECT *
FROM users
WHERE age BETWEEN 18 AND 30;
```

#### **6.4 集合查询 IN**

```
SELECT *
FROM users
WHERE age IN (18, 20, 22);
```

反向：

```
SELECT *
FROM users
WHERE age NOT IN (18, 20);
```

注意：`NOT IN` 如果子查询结果包含 NULL，可能出现意料之外的结果。

#### **6.5 模糊查询 LIKE**

|符号|意思|
|---|---|
|`%`|任意长度字符|
|`_`|一个字符|

```
-- 名字以T开头
SELECT * FROM users
WHERE username LIKE 'T%';

-- 名字以m结尾
SELECT * FROM users
WHERE username LIKE '%m';

-- 名字包含o
SELECT * FROM users
WHERE username LIKE '%o%';

-- 第二个字符是o
SELECT * FROM users
WHERE username LIKE '_o%';
```

#### **6.6 NULL 判断**

```
-- 查询没有邮箱的数据
SELECT *
FROM users
WHERE email IS NULL;

-- 查询邮箱不为空的数据
SELECT *
FROM users
WHERE email IS NOT NULL;
```

特别注意：
```
-- 错误的 NULL 判断方式
WHERE email = NULL;

-- 正确
WHERE email IS NULL;
```

### **7. 排序、分组、聚合**

#### **7.1 ORDER BY：排序**
```
-- 按年龄升序
SELECT *
FROM users
ORDER BY age ASC;

-- 按年龄降序
SELECT *
FROM users
ORDER BY age DESC;

-- 先按年龄降序，再按ID升序
SELECT *
FROM users
ORDER BY age DESC, id ASC;
```

`ASC`：升序，默认值。
`DESC`：降序。

#### **7.2 LIMIT：限制查询数量**
```
-- 查询前10条
SELECT * FROM users LIMIT 10;

-- 从第10条开始，查询5条
SELECT * FROM users LIMIT 10, 5;

-- 等价写法
SELECT * FROM users LIMIT 5 OFFSET 10;
```

注意：`LIMIT offset, count` 中第一个参数是偏移量，第二个参数是返回数量。偏移量从 0 开始。

#### **7.3 聚合函数**

|函数|作用|
|---|---|
|COUNT()|统计数量|
|SUM()|求和|
|AVG()|平均值|
|MAX()|最大值|
|MIN()|最小值|

```
-- 统计用户数量
SELECT COUNT(*) FROM users;

-- 统计年龄平均值
SELECT AVG(age) FROM users;

-- 统计最大年龄
SELECT MAX(age) FROM users;

-- 统计最小年龄
SELECT MIN(age) FROM users;

-- 年龄总和
SELECT SUM(age) FROM users;
```

重点区别：

```
COUNT(*)       -- 统计所有行
COUNT(age)     -- 统计age不为NULL的行
COUNT(DISTINCT age) -- 统计不重复的非NULL年龄
```

#### **7.4 GROUP BY：分组**

例如，统计每种年龄有多少用户：

```
SELECT age, COUNT(*)
FROM users
GROUP BY age;
```

统计每个部门的平均工资：

```
SELECT department_id, AVG(salary)
FROM employees
GROUP BY department_id;
```

#### **7.5 HAVING：过滤分组结果**

```
-- 查询人数超过5人的年龄组
SELECT age, COUNT(*) AS total
FROM users
GROUP BY age
HAVING COUNT(*) > 5;
```

**WHERE 和 HAVING 的区别：**

|WHERE|HAVING|
|---|---|
|分组前过滤行|分组后过滤结果|
|不能直接使用聚合函数作为过滤条件|可以使用聚合函数|
|通常先执行|通常在 GROUP BY 之后|

### **8. 多表查询 JOIN**
假设有两张表：
- `users`：用户信息。
    
- `orders`：订单信息。

#### **8.1 INNER JOIN：内连接**
只返回两张表中匹配的数据。
```
SELECT *
FROM users u
INNER JOIN orders o
ON u.id = o.user_id;
```

#### **8.2 LEFT JOIN：左连接**
返回左表所有数据，右表没有匹配的记录时用 NULL 填充。
```
SELECT *
FROM users u
LEFT JOIN orders o
ON u.id = o.user_id;
```

#### **8.3 RIGHT JOIN：右连接**
返回右表所有数据。
```
SELECT *
FROM users u
RIGHT JOIN orders o
ON u.id = o.user_id;
```

**三种 JOIN 的区别**

![[Pasted image 20261128214435.png]]

MySQL 没有直接提供标准的 `FULL OUTER JOIN`，可以通过 `LEFT JOIN` 和 `RIGHT JOIN` 配合 `UNION` 实现。

#### **8.4 自连接**
一张表自己连接自己。

例如查询员工及其经理：

```
SELECT
    e.name AS employee,
    m.name AS manager
FROM employees e
LEFT JOIN employees m
ON e.manager_id = m.id;
```

#### **8.5 UNION：合并查询结果**

```
SELECT username FROM users_a
UNION
SELECT username FROM users_b;
```

`UNION`：合并并去重。

`UNION ALL`：合并但不去重，通常效率更高。

注意：两边查询的列数必须相同，对应列的数据类型需要兼容。

#### **8.6 子查询**
```
-- 查询工资高于平均工资的员工
SELECT *
FROM employees
WHERE salary > (
    SELECT AVG(salary)
    FROM employees
);
```

#### **8.7 EXISTS**
```
-- 查询至少拥有一个订单的用户
SELECT *
FROM users u
WHERE EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.user_id = u.id
);
```

反向：

```
-- 查询没有订单的用户
SELECT *
FROM users u
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.user_id = u.id
);
```

### **9. 常用 SQL 函数**
#### **9.1 字符串函数**

| 函数          | 作用     | 示例                       |
| ----------- | ------ | ------------------------ |
| CONCAT      | 字符串拼接  | `CONCAT('A','B')`        |
| LENGTH      | 字节长度   | `LENGTH('abc')`          |
| CHAR_LENGTH | 字符数量   | `CHAR_LENGTH('abc')`     |
| SUBSTRING   | 截取字符串  | `SUBSTRING('hello',1,2)` |
| LOWER       | 转小写    | `LOWER('ABC')`           |
| UPPER       | 转大写    | `UPPER('abc')`           |
| TRIM        | 去除首尾空格 | `TRIM(' abc ')`          |
| REPLACE     | 替换字符串  | `REPLACE('abc','a','x')` |

#### **9.2 数值函数**

```
SELECT ROUND(3.14159, 2);  -- 3.14

SELECT CEIL(3.2);          -- 4

SELECT FLOOR(3.8);         -- 3

SELECT ABS(-10);           -- 10

SELECT MOD(10, 3);         -- 1
```

#### **9.3 日期函数**

| 函数              | 作用         |
| --------------- | ---------- |
| NOW()           | 当前日期和时间    |
| CURDATE()       | 当前日期       |
| CURTIME()       | 当前时间       |
| YEAR()          | 获取年份       |
| MONTH()         | 获取月份       |
| DAY()           | 获取日期       |
| DATEDIFF()      | 两个日期相差的天数  |
| DATE_ADD()      | 日期增加       |
| DATE_SUB()      | 日期减少       |
| DATE_FORMAT()   | 日期格式化      |
| TIMESTAMPDIFF() | 计算指定单位的时间差 |

示例：
```
-- 当前时间
SELECT NOW();

-- 获取年份
SELECT YEAR(NOW());

-- 获取月份
SELECT MONTH(NOW());

-- 两个日期相差天数
SELECT DATEDIFF('2026-12-01', '2026-11-28');

-- 增加7天
SELECT DATE_ADD(NOW(), INTERVAL 7 DAY);

-- 格式化日期
SELECT DATE_FORMAT(NOW(), '%Y-%m-%d');
```

#### **9.4 NULL 处理函数**

```
-- 如果age为NULL，返回0
SELECT IFNULL(age, 0)
FROM users;

-- 返回第一个非NULL值
SELECT COALESCE(NULL, NULL, 10, 20);

-- NULLIF：两个值相等时返回NULL
SELECT NULLIF(10, 10);
```

#### **9.5 条件判断 CASE WHEN**

```
SELECT
    username,
    age,
    CASE
        WHEN age < 18 THEN '未成年'
        WHEN age < 60 THEN '成年人'
        ELSE '老年人'
    END AS age_group
FROM users;
```

也可以使用：
```
SELECT IF(age >= 18, '成年', '未成年')
FROM users;
```

### **10. 索引操作（INDEX）**

索引是 MySQL 性能优化的核心知识。
#### **10.1 创建索引**

```
-- 创建普通索引
CREATE INDEX idx_age
ON users(age);

-- 创建唯一索引
CREATE UNIQUE INDEX uk_email
ON users(email);

-- 创建联合索引
CREATE INDEX idx_age_name
ON users(age, username);
```

#### **10.2 删除索引**
```
DROP INDEX idx_age ON users;
```

#### **10.3 查看索引**
```
SHOW INDEX FROM users;
```

#### **10.4 建表时创建索引**

```
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50),
    age INT,
    INDEX idx_age(age)
);
```

#### **10.5 索引相关重要概念**

|概念|解释|
|---|---|
|主键索引|主键对应的索引|
|唯一索引|保证索引列唯一|
|普通索引|普通查询索引|
|联合索引|多个字段组成的索引|
|聚簇索引|InnoDB 中数据按主键索引组织|
|回表|通过二级索引找到主键后再取完整记录|
|覆盖索引|查询所需字段都能从索引中获得|

以后深入学习时，要重点理解 B+ 树和联合索引最左前缀原则。

### **11. 事务操作（TRANSACTION）**

事务是数据库的重要机制，尤其涉及多线程并发操作时。
#### **11.1 开启事务**

```
START TRANSACTION;
```

也可以：

```
BEGIN;
```

#### **11.2 提交事务**

```
COMMIT;
```

#### **11.3 回滚事务**

```
ROLLBACK;
```

#### **11.4 保存点**

```
START TRANSACTION;

UPDATE users
SET age = 25
WHERE id = 1;

SAVEPOINT point1;

UPDATE users
SET age = 30
WHERE id = 2;

-- 回滚到保存点
ROLLBACK TO SAVEPOINT point1;

-- 提交事务
COMMIT;
```

#### **11.5 自动提交**

```
-- 关闭自动提交
SET autocommit = 0;

-- 开启自动提交
SET autocommit = 1;
```

#### **11.6 隔离级别**

```
-- 查看当前会话隔离级别
SELECT @@transaction_isolation;

-- 设置当前会话隔离级别
SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
```

四种隔离级别：

|隔离级别|特点|
|---|---|
|READ UNCOMMITTED|可能出现脏读|
|READ COMMITTED|避免脏读|
|REPEATABLE READ|避免不可重复读，InnoDB 默认级别|
|SERIALIZABLE|串行化执行，隔离程度最高|

#### **11.7 行锁相关操作**

```
START TRANSACTION;

-- 查询并锁定符合条件的记录
SELECT *
FROM users
WHERE id = 1
FOR UPDATE;

UPDATE users
SET age = 30
WHERE id = 1;

COMMIT;
```

MySQL 8.0 还支持：

```
SELECT *
FROM users
WHERE id = 1
FOR SHARE;
```

`FOR UPDATE` 是排他锁定读，`FOR SHARE` 是共享锁定读。具体锁住哪些记录，还取决于索引、查询条件和隔离级别。

### **12. 用户与权限管理**

#### **12.1 创建用户**

```
CREATE USER 'test'@'localhost'
IDENTIFIED BY 'your_password';
```

#### **12.2 查看用户**

```
SELECT user, host
FROM mysql.user;
```

#### **12.3 授予权限**

```
-- 授予全部权限
GRANT ALL PRIVILEGES
ON school.*
TO 'test'@'localhost';

-- 只授予查询权限
GRANT SELECT
ON school.*
TO 'test'@'localhost';
```

#### **12.4 查看权限**

```
SHOW GRANTS FOR 'test'@'localhost';
```

#### **12.5 撤销权限**

```
REVOKE SELECT
ON school.*
FROM 'test'@'localhost';
```

#### **12.6 删除用户**

```
DROP USER 'test'@'localhost';
```

注意：使用 `CREATE USER`、`GRANT` 等正常账户管理语句后，一般不需要手动执行 `FLUSH PRIVILEGES`。

### **13. 视图与临时表**

#### **13.1 创建视图**

```
CREATE VIEW adult_users AS
SELECT *
FROM users
WHERE age >= 18;
```

#### **13.2 查询视图**

```
SELECT *
FROM adult_users;
```

#### **13.3 删除视图**

```
DROP VIEW adult_users;
```

#### **13.4 创建临时表**

```
CREATE TEMPORARY TABLE temp_users (
    id INT,
    username VARCHAR(50)
);
```

临时表只在当前数据库会话中有效，连接关闭后自动删除。

临时窗口模板
```
WITH t AS (
    SELECT
        *,
        RANK() OVER (
            PARTITION BY 分组字段
            ORDER BY 排名字段 DESC
        ) AS ranking
    FROM 表名
)
SELECT *
FROM t
WHERE ranking = 1;
```