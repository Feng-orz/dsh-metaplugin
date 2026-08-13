# rc.6 原生列表兼容补丁

DeepSeek Harness 0.1.0-rc.6 的官方插件列表没有内部扩展槽。本补丁只给官方
`dsh-client-ui-settings-plugin-inventory` 增加两个通用槽：列表标题操作区和卡片扩展区。
它不创建第二套列表，也不改变 Loader 或插件格式。

```powershell
node patches/local-compat/apply.mjs "D:\path\to\DeepSeek Harness"
```

脚本会核对官方 rc.6 文件的 SHA256，版本不符就拒绝修改；成功前先做语法检查，
随后保存原文件备份。恢复命令：

```powershell
node patches/local-compat/restore.mjs
```

Harness 将来原生提供同名扩展槽后，可以删除这层兼容补丁。
