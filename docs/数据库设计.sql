-- 拾鲜 · AI 冰箱食材管家 —— 数据模型（可选迁移脚本）
-- 重要说明：当前交付版本【不使用数据库】，数据保存在浏览器 localStorage（键 shixian.v1）。
-- 本文件是与之等价的 5 张表结构，用于二次开发迁移到 SQLite / MySQL / PostgreSQL，
-- 字段与源码 数据库字典（源码说明.md 第三节）一一对应，可直接执行。
-- 生成日期：2026-12-02

-- 1) 食材表：对应 S.items
CREATE TABLE IF NOT EXISTS items (
  id          VARCHAR(32)  PRIMARY KEY,          -- uid() 生成
  name        VARCHAR(64)  NOT NULL,             -- 品名（入库时同名合并）
  cat         VARCHAR(16)  NOT NULL DEFAULT '其他', -- 品类：叶菜/果菜/菌菇/蛋类/肉类/乳品/豆制品/主食/水果/其他
  spec        VARCHAR(32)  DEFAULT '',           -- 规格：300g / 10枚 / 1L
  qty         INT          NOT NULL DEFAULT 1,   -- 同一食材的份数（再次入库 +1）
  price       DECIMAL(8,2) NOT NULL DEFAULT 0,   -- 入库单价（元）
  buy_date    DATE         NOT NULL,             -- 购买日期
  shelf_days  INT          NOT NULL,             -- 基准冷藏保质天数（来自 CATS 词典）
  storage     VARCHAR(8)   NOT NULL DEFAULT '冷藏', -- 冷藏/冷冻/常温
  opened      BOOLEAN      NOT NULL DEFAULT 0,   -- 是否已开封（是则剩余天数 ×0.72）
  created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP
);

-- 2) 事件表：对应 S.events（采购 / 吃掉 / 丢弃），全部统计口径的来源
CREATE TABLE IF NOT EXISTS events (
  id     VARCHAR(32) PRIMARY KEY,
  type   VARCHAR(12) NOT NULL CHECK (type IN ('purchase','eaten','waste')),
  name   VARCHAR(64) NOT NULL,
  cat    VARCHAR(16) NOT NULL DEFAULT '其他',
  price  DECIMAL(8,2) NOT NULL DEFAULT 0,
  ts     DATE        NOT NULL,
  urgent BOOLEAN     NOT NULL DEFAULT 0  -- 丢弃/吃掉时是否处于临期窗口内
);

-- 3) 偏好表：对应 S.prefs（单行配置）
CREATE TABLE IF NOT EXISTS prefs (
  user_id    VARCHAR(32) PRIMARY KEY DEFAULT 'local',
  warn_days  INT     NOT NULL DEFAULT 3,   -- 临期阈值（天）
  spicy      TINYINT NOT NULL DEFAULT 1,   -- 可接受辣度 0 不辣 / 1 微辣 / 2 中辣
  veg_only   BOOLEAN NOT NULL DEFAULT 0,   -- 只要素菜
  avoid      VARCHAR(128) DEFAULT ''       -- 忌口，逗号分隔
);

-- 4) 收藏表：对应 S.favs（原为字符串数组）
CREATE TABLE IF NOT EXISTS favs (
  user_id    VARCHAR(32) NOT NULL DEFAULT 'local',
  recipe     VARCHAR(64) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, recipe)
);

-- 5) 采购清单：对应 S.shopping
CREATE TABLE IF NOT EXISTS shopping (
  id     VARCHAR(32) PRIMARY KEY,
  name   VARCHAR(64) NOT NULL,
  note   VARCHAR(128) DEFAULT '',   -- 例：来自「番茄炒蛋」
  done   BOOLEAN NOT NULL DEFAULT 0
);

-- 统计口径用的索引（近 30 天滚动窗口、按类型汇总）
CREATE INDEX IF NOT EXISTS idx_events_ts       ON events (ts);
CREATE INDEX IF NOT EXISTS idx_events_type_ts  ON events (type, ts);
CREATE INDEX IF NOT EXISTS idx_items_days      ON items (shelf_days);

-- 常见统计 SQL（与页面「数据看板」口径一致）
-- 近 30 天采购金额、丢弃金额、浪费率：
--   SELECT
--     SUM(CASE WHEN type='purchase' THEN price ELSE 0 END) AS buy_amt,
--     SUM(CASE WHEN type='waste'    THEN price ELSE 0 END) AS waste_amt,
--     100.0 * SUM(CASE WHEN type='waste' THEN 1 ELSE 0 END)
--           / NULLIF(SUM(CASE WHEN type='purchase' THEN 1 ELSE 0 END),0) AS waste_rate
--   FROM events WHERE ts >= DATE_SUB(CURDATE(), INTERVAL 29 DAY);
--
-- 临期（剩余天数模型，MySQL 写法；基准天数×存放系数×开封系数 − 已放天数）：
--   SELECT name, shelf_days,
--          ROUND(shelf_days * CASE storage WHEN '冷冻' THEN 2.6 ELSE 1.0 END
--                * CASE WHEN opened THEN 0.72 ELSE 1.0 END)
--          - DATEDIFF(CURDATE(), buy_date) AS days_left
--   FROM items ORDER BY days_left ASC;
--
-- 方言差异：
--   SQLite：本文件语法可直接执行。
--   MySQL 8：去掉索引语句里的 IF NOT EXISTS；DATE_SUB/CURDATE/DATEDIFF 可直接用；
--            PostgreSQL：BOOLEAN 保留，DATE_TYPE 用 date，DATEDIFF 换成 (CURRENT_DATE - buy_date)。