# Văn phòng ảo cho Orca

Panel ở thanh bên phải của Orca, hiện các bot như đang ngồi làm trong văn phòng. Mỗi nhóm chat là một phòng, mỗi bot một bàn. Có nhiều dự án thì chọn phòng ở hàng tên trên cùng.

| Nhìn thấy | Nghĩa là |
|---|---|
| Đèn bàn vàng, bot gõ phím | Đang làm |
| Đèn bàn cam | Đang làm hơn 30 phút, nên mở chat xem lại |
| Đèn tắt | Rảnh |
| Dấu ! hồng | Chờ bạn duyệt ở mục Needs you |
| Dấu ! đỏ | Lượt gần nhất bị lỗi |
| Bot cầm giấy đi sang bàn khác | Vừa gửi tin cho bot đó (tin thật, không diễn) |
| Giấy nhớ trên bảng | Mỗi tờ một việc, màu theo trạng thái |

Dưới căn phòng là danh sách bot, bảng việc, worker và các tin trao đổi. Bấm vào bot hoặc tin nhắn để đọc nội dung.

## Chỉ xem

Plugin chỉ chạy năm lệnh xem của Orca, liệt kê trong `src/cli.ts`: danh sách bot, danh sách chat, danh sách việc, tin nhắn giữa các bot (cả nội dung), worker đang chạy. Không gửi tin, không giao việc, không sửa file, không dùng mạng. Chỉ đọc khi panel đang mở.

Orca vẫn xếp plugin vào loại **trusted worker** vì nó phải chạy lệnh `orca`. Loại này có quyền ngang tài khoản của bạn trên máy, nên chỉ cài bản bạn tin.

## Cài và gỡ

```powershell
orca plugin install D:\orca_builder\virtual-office
orca plugin disable local.virtual-office
orca plugin uninstall local.virtual-office
```

Lệnh cài sẽ hỏi duyệt quyền. Tắt hoặc gỡ không ảnh hưởng tới bot, prompt hay dự án.

## Sửa

- `src/cli.ts`: các lệnh xem được phép
- `src/office.ts`: đổi dữ liệu của Orca thành phòng, người, tin nhắn
- `panel/scene.js`: hình vẽ, chỗ ngồi, màu áo của từng vai
- `panel/office.js`: cập nhật màn hình, bot đi lại

Chạy `orca plugin test .` sau khi sửa.
