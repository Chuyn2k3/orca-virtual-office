# Văn phòng ảo cho Orca

Panel ở thanh bên phải của Orca, hiện các bot như đang làm trong một trung tâm điều hành. Mỗi nhóm chat là một phòng, mỗi bot một bàn với màu ánh sáng riêng. Có nhiều dự án thì chọn phòng ở hàng tên trên cùng.

| Nhìn thấy | Nghĩa là |
|---|---|
| Màn hình ảnh nổi, vòng sáng quanh bàn, mạch sáng chảy dưới sàn | Đang làm |
| Vòng sáng cam, đứng yên | Đang làm hơn 30 phút, nên mở chat xem lại |
| Bàn không sáng | Rảnh |
| Dấu ! hồng | Chờ bạn duyệt ở mục Needs you |
| Dấu ! đỏ | Lượt gần nhất bị lỗi |
| Bot mang bảng sáng đi sang bàn khác | Vừa giao việc cho bot đó |
| Tia sáng chạy dọc sàn sang bàn khác | Vừa hỏi, trả lời hoặc nhắn cho bot đó |
| Vành sáng ở góc trước, kèm số như 2/7 | Số việc đã xong trên tổng số việc |
| Màn hình lớn trên tường | Mỗi thẻ một việc, mỗi cột một trạng thái |
| Drone bay cạnh vành sáng | Mỗi chiếc là một worker đang chạy (tối đa bốn) |

Mọi hiệu ứng về công việc đều theo dữ liệu thật của Orca. Khi máy bật chế độ giảm chuyển động thì các hiệu ứng đứng yên.

Dưới căn phòng là danh sách bot, bảng việc, worker và các tin trao đổi. Bấm vào bot hoặc tin nhắn để đọc nội dung.

## Chỉ xem

Plugin chỉ chạy năm lệnh xem của Orca, liệt kê trong `src/cli.ts`: danh sách bot, danh sách chat, danh sách việc, tin nhắn giữa các bot (cả nội dung), worker đang chạy. Không gửi tin, không giao việc, không sửa file, không dùng mạng. Chỉ đọc khi panel đang mở.

Orca vẫn xếp plugin vào loại **trusted worker** vì nó phải chạy lệnh `orca`. Loại này có quyền ngang tài khoản của bạn trên máy, nên chỉ cài bản bạn tin.

## Cài

Repo này riêng tư, nên máy phải đăng nhập GitHub trước, chỉ một lần:

```powershell
gh auth login
gh auth setup-git
```

Cài thẳng từ GitHub, không cần tải repo về:

```powershell
orca plugin install Chuyn2k3/orca-virtual-office
```

Lần đầu, lệnh dừng lại với `approval_required`, liệt kê quyền plugin cần và in sẵn một lệnh có `--approve`. Xem rồi chạy lệnh đó. Orca báo plugin đang tắt thì chạy `orca plugin system on`.

Mở panel, cập nhật, tắt, gỡ:

```powershell
orca plugin open chuyn2k3.virtual-office --panel office
orca plugin update chuyn2k3.virtual-office
orca plugin disable chuyn2k3.virtual-office
orca plugin uninstall chuyn2k3.virtual-office
```

Tắt hoặc gỡ không ảnh hưởng tới bot, prompt hay dự án. Muốn cài cả công ty 8 bot trên máy mới thì xem `INSTALL.md` trong repo `Chuyn2k3/ai-company`.

Cài từ folder để sửa code: `orca plugin install <folder>`. Bản này có tên `local.virtual-office`, Orca coi là plugin khác với bản cài từ GitHub, nên chỉ cài một trong hai.

## Sửa

- `src/cli.ts`: các lệnh xem được phép
- `src/office.ts`: đổi dữ liệu của Orca thành phòng, người, tin nhắn
- `panel/scene.js`: hình vẽ, chỗ ngồi, màu áo của từng vai
- `panel/office.js`: cập nhật màn hình, bot đi lại

Chạy `orca plugin test .` sau khi sửa.
