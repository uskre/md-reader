; 安装结束后给 .md 文件换上专用的文档图标，并通知资源管理器刷新图标
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\MDReader.Markdown\DefaultIcon" "" "$INSTDIR\md-file.ico"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
