import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let directory: string
const file = (name: string) => join(directory, name)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const upload = (page: Page, name: string) => page.locator('input[type=file]').setInputFiles(file(name))
const summary = (page: Page) => page.locator('dd')
const count = (page: Page) => page.locator('.count')
async function drawCut(page: Page, start: number, end: number) {
  const plot = page.locator('[part="wrapper"]')
  await plot.scrollIntoViewIfNeeded()
  const box = (await plot.boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * start, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * end, y, { steps: 15 })
  await page.mouse.up()
}
const run = (...args: string[]) => execFileSync('ffmpeg', ['-loglevel', 'error', ...args])

test.beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'audiotrim-'))
  // 2 s silence, 2 s tone, 2 s silence, 2 s tone, 2 s silence.
  const sine = '0.5*sin(2*PI*440*t)'
  const make = (name: string, expr: string, duration: number) =>
    run('-f', 'lavfi', '-i', `aevalsrc='${expr}':s=48000:d=${duration}`, '-ac', '2', file(name))
  make('cuts.wav', `${sine}*(between(t,2,4)+between(t,6,8))`, 10)
  make('silent.wav', '0', 4)
  make('quiet.wav', `${sine}*if(between(t,1,3),0.004,1)`, 4)
  make('tone.wav', sine, 5)
  for (const ext of ['mp3', 'm4a', 'flac']) run('-i', file('cuts.wav'), file('cuts.' + ext))
  run(
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=321:sample_rate=16000:duration=3600',
    '-af',
    "volume=enable='lt(mod(t,3),1.8)':volume=0",
    file('hour.flac'),
  )
})
test.afterAll(() => rmSync(directory, { recursive: true, force: true }))

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(button(page, 'Chọn tệp âm thanh')).toBeVisible()
})

test('local import, waveform, playback, seeking, zoom, preview and both downloads', async ({ page }) => {
  const requests: string[] = []
  const pageErrors: Error[] = []
  page.on('pageerror', (e) => pageErrors.push(e))
  const origin = new URL(page.url()).origin
  page.on('request', (request) => {
    if (request.url().startsWith('http')) {
      expect(new URL(request.url()).origin).toBe(origin)
      expect(request.method()).toBe('GET')
      requests.push(request.url())
    }
  })
  const choose = page.waitForEvent('filechooser')
  await button(page, 'Chọn tệp âm thanh').click()
  await (await choose).setFiles(file('cuts.wav'))
  await expect(count(page)).toHaveText('3')
  expect(requests.some((url) => url.endsWith('.wasm'))).toBeTruthy()
  await expect(summary(page)).toHaveText(['10 giây', '5,2 giây', '4,8 giây'])
  await expect(page.locator('[part~="region"]')).toHaveCount(3)
  const box = (await page.locator('.wave').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.3, box.y + 90)
  await expect(page.locator('.timecode')).toContainText('00:03,0')
  await button(page, 'Phát').click()
  await expect(button(page, 'Tạm dừng')).toBeVisible()
  await expect(page.locator('.timecode')).not.toContainText('00:03,0')
  await button(page, 'Tạm dừng').click()
  await button(page, 'Phóng to').click()
  await expect
    .poll(() => page.locator('[part="scroll"]').evaluate((el) => el.scrollWidth / el.clientWidth))
    .toBeGreaterThan(1.8)
  await button(page, 'Xem toàn bộ sóng âm').click()
  await button(page, 'Bản đã cắt').click()
  await expect(page.locator('.timecode')).toContainText('00:04,8')
  await expect(page.locator('[part~="region"]')).toHaveCount(0)
  await button(page, 'Phát').click()
  await expect(button(page, 'Tạm dừng')).toBeVisible()
  await button(page, 'Bản gốc').click()
  await expect(page.locator('[part~="region"]')).toHaveCount(3)

  for (const format of ['WAV', 'MP3']) {
    await button(page, 'Tải về máy').click()
    await page.locator('.format').filter({ hasText: format }).click()
    const downloading = page.waitForEvent('download')
    await button(page, 'Tải tệp ' + format).click()
    const download = await downloading
    expect(download.suggestedFilename()).toBe('cuts-da-cat.' + format.toLowerCase())
    const output = await download.path()
    const info = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output], { encoding: 'utf8' }),
    )
    expect(info.streams[0].sample_rate).toBe('48000')
    expect(info.streams[0].channels).toBe(2)
    const pcm = run('-i', output, '-f', 's16le', '-')
    expect(pcm.length / (48000 * 4)).toBeCloseTo(4.8, 3)
    for (const [seconds, tone] of [
      [0.1, false],
      [0.4, true],
      [2.4, false],
      [3, true],
      [4.7, false],
    ] as const) {
      const samples = pcm.subarray(seconds * 192000, seconds * 192000 + 3840)
      expect(samples.some((byte) => byte > 20 && byte < 235)).toBe(tone)
    }
  }
  expect(pageErrors).toEqual([])
})

test('dragging, adjusting, excluding and deleting regions with undo/redo and overlap', async ({ page }) => {
  await upload(page, 'tone.wav')
  await expect(page.getByText('Chưa có đoạn nào để cắt')).toBeVisible()
  await drawCut(page, 0.25, 0.55)
  await expect(count(page)).toHaveText('1')
  await expect(page.locator('[part="cut-name"]')).toHaveText('Đoạn tự chọn 1')
  await button(page, 'Sửa đoạn 1').click()
  await page.getByLabel('Bắt đầu (giây)').fill('2,5')
  await page.getByLabel('Kết thúc (giây)').fill('2')
  await button(page, 'Lưu thay đổi').click()
  await expect(page.getByRole('alert')).toContainText('Mốc bắt đầu')
  await page.getByLabel('Bắt đầu (giây)').fill('0,5')
  await button(page, 'Lưu thay đổi').click()
  await expect(summary(page).last()).toHaveText('3,5 giây')
  await button(page, 'Về đầu bản ghi').click()
  await drawCut(page, 0.02, 0.2)
  await expect(count(page)).toHaveText('2')
  await button(page, 'Sửa đoạn 1').click()
  await page.getByLabel('Bắt đầu (giây)').fill('0')
  await page.getByLabel('Kết thúc (giây)').fill('1')
  await button(page, 'Lưu thay đổi').click()
  await expect(summary(page).last()).toHaveText('3 giây')
  await page.getByRole('checkbox', { name: 'Cắt đoạn 1', exact: true }).uncheck()
  await expect(summary(page).last()).toHaveText('3,5 giây')
  await button(page, 'Chọn tất cả').click()
  await expect(summary(page).last()).toHaveText('3 giây')
  await button(page, 'Xóa dấu cắt đoạn 2').click()
  await expect(count(page)).toHaveText('1')
  await button(page, 'Hoàn tác').click()
  await expect(count(page)).toHaveText('2')
  await button(page, 'Làm lại').click()
  await expect(count(page)).toHaveText('1')
  await upload(page, 'silent.wav')
  await expect(page.getByText('silent.wav')).toBeVisible()
  await expect(button(page, 'Hoàn tác')).toBeDisabled()
  await expect(summary(page).last()).toHaveText('0 giây')
  await expect(button(page, 'Tải về máy')).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Cắt đoạn 1', exact: true }).uncheck()
  await expect(summary(page).last()).toHaveText('4 giây')
})

test('select, resize and move detected silence on the waveform', async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 900 })
  await upload(page, 'cuts.wav')
  const middle = page.locator('[part~="region"]').nth(1)
  await middle.click()
  const bounds = async () => {
    const text = await page.locator('.selected .region-name span').innerText()
    return text.split(' – ').map((t) => Number(t.slice(3).replace(',', '.')))
  }
  const width = (await page.locator('.wave').boundingBox())!.width
  const drag = async (box: { x: number; y: number; width: number }) => {
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y + 65)
    await page.mouse.down()
    await page.mouse.move(x + width * 0.05, box.y + 65, { steps: 10 })
    await page.mouse.up()
  }
  await drag((await page.locator('[part~="region-handle-left"]').boundingBox())!)
  expect((await bounds())[0]).toBeCloseTo(4.7, 1)
  expect((await bounds())[1]).toBeCloseTo(5.8, 1)
  await drag((await middle.boundingBox())!)
  expect((await bounds())[0]).toBeCloseTo(5.2, 1)
  expect((await bounds())[1]).toBeCloseTo(6.3, 1)
  const displayed = await page.locator('.selected .region-name span').innerText()
  const [start, end] = displayed.split(' – ')
  await expect(middle.locator('[part="cut-start"]')).toHaveText(start)
  await expect(middle.locator('[part="cut-end"]')).toHaveText(end)
  await page.keyboard.press('Delete')
  await expect(count(page)).toHaveText('2')
})

test('threshold, minimum duration and padding change detection results', async ({ page }) => {
  await upload(page, 'quiet.wav')
  await expect(summary(page).last()).toHaveText('2,4 giây')
  await button(page, 'Cài đặt tìm khoảng lặng').click()
  for (const [name, value, expected] of [
    ['Mức âm thanh (dB)', '-65', '4 giây'],
    ['Mức âm thanh (dB)', '-40', '2,4 giây'],
    ['Khoảng nghỉ (ms)', '500', '3 giây'],
    ['Độ dài tối thiểu (giây)', '3', '4 giây'],
  ]) {
    await page.getByLabel(name).fill(value)
    await page.getByLabel(name).press('Enter')
    await button(page, 'Tìm khoảng lặng').click()
    await expect(summary(page).last()).toHaveText(expected)
  }
})

test('unsupported or corrupt file, then drop MP3 and replace with M4A and FLAC', async ({ page }) => {
  for (const name of ['invalid.txt', 'broken.wav']) {
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'audio/wav', buffer: Buffer.from('bad file') })
    await expect(page.getByRole('alert')).toContainText(/chọn tệp/i)
    await button(page, 'Đóng thông báo').click()
  }
  await page.evaluate(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.id = 'drop-source'
    document.body.append(input)
  })
  await page.locator('#drop-source').setInputFiles(file('cuts.mp3'))
  await page.locator('#drop-source').evaluate((el) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add((el as HTMLInputElement).files![0])
    document
      .querySelector('.import-area')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }))
    el.remove()
  })
  for (const ext of ['mp3', 'm4a', 'flac']) {
    if (ext !== 'mp3') await upload(page, 'cuts.' + ext)
    await expect(page.getByText('cuts.' + ext)).toBeVisible()
    await expect(count(page)).toHaveText('3')
  }
})

test('cancel, recover, then process an hour while the UI remains responsive', async ({ page }) => {
  await upload(page, 'hour.flac')
  await button(page, 'Hủy').click()
  await expect(button(page, 'Chọn tệp âm thanh')).toBeVisible()
  await upload(page, 'hour.flac')
  await expect(button(page, 'Hủy')).toBeVisible()
  const frames = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now()
        let n = 0
        function frame() {
          n++
          if (performance.now() - start < 350) requestAnimationFrame(frame)
          else resolve(n)
        }
        requestAnimationFrame(frame)
      }),
  )
  expect(frames).toBeGreaterThan(3)
  await expect(summary(page).first()).toHaveText('1 giờ', { timeout: 45000 })
  await expect(button(page, 'Phát')).toBeEnabled()
  await expect(count(page)).toHaveText('1200')
  await expect(page.locator('[part="region-content"]')).toHaveCount(0)
  expect(await page.locator('.region-list').evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
  const zoom = page.getByRole('slider', { name: 'Độ phóng to' })
  await zoom.press('End')
  await expect(page.locator('[part="cut-name"]:visible').first()).toHaveText('Khoảng lặng 1')
  await zoom.press('Home')
  await expect(page.locator('[part="cut-name"]:visible')).toHaveCount(0)
  await button(page, 'Xóa tất cả').click()
  await expect(count(page)).toHaveText('0')
  await button(page, 'Hoàn tác').click()
  await expect(count(page)).toHaveText('1200')
  await page.getByRole('button', { name: /^Khoảng lặng 1200 / }).click()
  await expect(page.locator('.timecode')).toContainText('59:57')
  await button(page, 'Bản đã cắt').click()
  await expect(page.getByLabel('Sóng âm bản đã cắt')).toBeVisible()
})

test('mobile layout has no horizontal overflow with a recording', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await upload(page, 'cuts.wav')
  await expect(count(page)).toHaveText('3')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
  await page.locator('[part~="region"]').nth(1).click()
  await expect(page.locator('.cut-detail')).toContainText('Khoảng lặng 2 · 00:04,20 – 00:05,80')
  await drawCut(page, 0.23, 0.36)
  await expect(count(page)).toHaveText('4')
})

test('Vietnamese guidance, large controls and keyboard navigation on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await expect(page.locator('.transport')).toHaveCount(0)
  await button(page, 'Hướng dẫn').click()
  await expect(page.getByRole('dialog')).toContainText('Bản đã cắt')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await upload(page, 'cuts.wav')
  await expect(count(page)).toHaveText('3')
  await expect(button(page, 'Phát')).toBeEnabled()
  await button(page, 'Cài đặt tìm khoảng lặng').click()
  await page.getByLabel('Độ dài tối thiểu (giây)').fill('1,5')
  await page.getByLabel('Độ dài tối thiểu (giây)').press('Enter')
  await expect(page.getByRole('slider', { name: 'Độ dài tối thiểu' })).toHaveValue('1.5')
  await expect(page.getByLabel('Độ dài tối thiểu (giây)')).toHaveValue('1,5')
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = ''
    })
    expect(
      await page
        .locator('button:visible')
        .evaluateAll((buttons) =>
          buttons.filter((b) => b.clientHeight < 42 || b.clientWidth < 42).map((b) => b.textContent),
        ),
    ).toEqual([])
  }
  await button(page, 'Tải về máy').click()
  await expect(page.getByRole('dialog')).toContainText('Tệp gốc vẫn được giữ nguyên')
  await button(page, 'Đóng').click()
})

test('long filenames keep their extension and metadata visible in the player header', async ({ page }) => {
  const name = 'Bản ghi cuộc họp. tháng 12 '.repeat(6) + 'phiên cuối.WAV'
  await page.locator('input[type=file]').setInputFiles({
    name, mimeType: 'audio/wav', buffer: readFileSync(file('cuts.wav')),
  })
  await expect(count(page)).toHaveText('3')
  const title = page.locator('.file-name h2')
  const stem = title.locator('span').first()
  const suffix = title.locator('span').last()
  const meta = page.locator('.file-name .file-meta')
  await expect(title).toHaveAttribute('title', name)
  await expect(stem).toHaveCSS('text-overflow', 'ellipsis')
  await expect(suffix).toHaveText('.WAV')
  await expect(meta).toContainText('MB · 48 kHz')
  for (const width of [1280, 768, 320]) {
    await page.setViewportSize({ width, height: 720 })
    expect(await stem.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
    await expect(suffix).toBeInViewport({ ratio: 1 })
    await expect(meta).toBeVisible()
    const heading = (await title.boundingBox())!
    expect((await meta.boundingBox())!.y).toBeGreaterThanOrEqual(heading.y + heading.height)
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
})

test('AudioTrim pins the entire player and moves the dB guide without changing edits', async ({ page }) => {
  await expect(page).toHaveTitle(/AudioTrim/)
  await expect(page.locator('.brand')).toHaveText('AudioTrim')
  await upload(page, 'quiet.wav')
  await expect(summary(page).last()).toHaveText('2,4 giây')
  await expect(page.getByRole('heading', { name: 'Cắt khoảng lặng', exact: true })).toHaveCount(0)
  const actions = page.locator('.file-head button')
  await expect(actions).toHaveText(['Đổi tệp', '', '', 'Tải về máy'])
  await expect(actions.nth(1)).toHaveAccessibleName('Hoàn tác')
  await expect(actions.nth(2)).toHaveAccessibleName('Làm lại')
  await expect(page.locator('.cut-controls dd')).toHaveCount(3)
  await expect(button(page, 'Cài đặt tìm khoảng lặng')).toHaveText('')
  await button(page, 'Cài đặt tìm khoảng lặng').click()
  const slider = page.getByRole('slider', { name: 'Mức âm thanh', exact: true })
  const field = page.getByLabel('Mức âm thanh (dB)')
  const guide = page.locator('.threshold-band')
  await expect(guide).toHaveText('Ngưỡng -40 dB')
  await slider.press('ArrowRight')
  await expect(guide).toHaveText('Ngưỡng -39 dB')
  await field.fill('-65')
  await expect(guide).toHaveText('Ngưỡng -65 dB')
  await expect(summary(page).last()).toHaveText('2,4 giây')
  await button(page, 'Phóng to').click()
  const player = page.getByRole('region', { name: 'Trình phát âm thanh' })
  const header = page.getByRole('banner')
  const apply = button(page, 'Đặt lại thông số ban đầu')
  for (const [width, height] of [
    [1280, 720],
    [1001, 458],
    [768, 850],
    [375, 740],
    [320, 568],
    [640, 340],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(async () => {
        await apply.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        const panel = (await player.boundingBox())!
        const action = (await apply.boundingBox())!
        const bar = (await header.boundingBox())!
        return bar.y === 0 && panel.y === bar.height &&
          action.y > panel.y + panel.height && action.y + action.height <= height
      })
      .toBe(true)
    await expect(player).toBeInViewport({ ratio: 1 })
    const content = player.locator('.player-content')
    await expect(content).toHaveCSS('overflow-y', 'visible')
    await expect.poll(() => content.evaluate((el) => el.scrollHeight - el.clientHeight), {
      message: `Player height at ${width} × ${height}`,
    }).toBeLessThanOrEqual(1)
    const help = (await button(page, 'Hướng dẫn').boundingBox())!
    expect(help.y).toBeGreaterThanOrEqual(6)
    expect((await header.boundingBox())!.height - help.y - help.height).toBeGreaterThanOrEqual(6)
    if (width === 1001) {
      await expect(player.locator('.detect span')).toBeVisible()
      await expect(player.locator('.play span')).toBeVisible()
    }
    for (const section of ['.file-head', '.cut-controls', '.wave-frame', '.transport']) {
      await expect(player.locator(section)).toBeInViewport({ ratio: 1 })
    }
    await expect(player.locator('[part="timeline"]')).toBeInViewport()
    const scrollPosition = await page.evaluate(() => window.scrollY)
    await button(page, 'Phát').click()
    await button(page, 'Tạm dừng').click()
    await expect(apply).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollPosition)
    const wrapper = page.locator('[part="wrapper"]')
    await expect
      .poll(async () => {
        const plot = (await wrapper.boundingBox())!
        const band = (await guide.boundingBox())!
        const top = plot.y + (plot.height * 65) / 180
        return Math.abs(band.y - top) + Math.abs(band.height - (plot.height * 25) / 90)
      })
      .toBeLessThan(2)
  }
  await button(page, 'Tìm khoảng lặng').click()
  await expect(summary(page).last()).toHaveText('4 giây')
  await button(page, 'Cài đặt tìm khoảng lặng').click()
  await expect(guide).toHaveCount(0)
})

test('wide layout and persistent light and dark themes', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('header')).not.toContainText('Tệp chỉ được xử lý')
  await expect(button(page, 'Chuyển sang giao diện sáng')).toHaveText('')
  await button(page, 'Chuyển sang giao diện sáng').click()
  await page.reload()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
  for (const selector of ['.welcome', '.editor']) {
    if (selector === '.editor') await upload(page, 'cuts.wav')
    await expect(page.locator(selector)).toBeVisible()
    expect((await page.locator(selector).boundingBox())!.width).toBeCloseTo(1920 * 0.92, 0)
  }
  await expect(button(page, 'Chuyển sang giao diện tối')).toHaveText('')
  await button(page, 'Chuyển sang giao diện tối').click()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(count(page)).toHaveText('3')
})

test('wave labels follow list order, exclusions, clearing and undo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await upload(page, 'cuts.wav')
  await expect(count(page)).toHaveText('3')
  await expect(button(page, 'Thêm đoạn')).toHaveCount(0)
  const names = page.locator('[part="cut-name"]:visible')
  await expect(names).toHaveText(['Khoảng lặng 1', 'Khoảng lặng 2', 'Khoảng lặng 3'])
  const middle = page.locator('[part~="silence-1"]')
  await expect(middle.locator('[part="cut-start"]')).toHaveText('00:04,20')
  await expect(middle.locator('[part="cut-end"]')).toHaveText('00:05,80')
  await drawCut(page, 0.23, 0.38)
  await expect(count(page)).toHaveText('4')
  await expect(middle.locator('[part="cut-name"]')).toHaveText('Khoảng lặng 3')
  await expect(page.locator('.region-name strong').nth(2)).toHaveText('Khoảng lặng 3')
  await button(page, 'Bỏ chọn tất cả').click()
  await expect(names).toHaveCount(0)
  await expect(count(page)).toHaveText('4')
  await button(page, 'Chọn tất cả').click()
  await page.getByRole('checkbox', { name: 'Cắt đoạn 3' }).uncheck()
  await expect(middle.locator('[part="cut-name"]')).toBeHidden()
  await button(page, 'Xóa tất cả').click()
  await expect(count(page)).toHaveText('0')
  await expect(page.locator('[part~="region"]')).toHaveCount(0)
  await expect(summary(page).last()).toHaveText('10 giây')
  await button(page, 'Hoàn tác').click()
  await expect(count(page)).toHaveText('4')
  await expect(page.getByRole('checkbox', { name: 'Cắt đoạn 3' })).not.toBeChecked()
  await expect(names).toHaveCount(3)
  await button(page, 'Làm lại').click()
  await expect(count(page)).toHaveText('0')
  await button(page, 'Tìm khoảng lặng').click()
  await expect(names).toHaveCount(3)
})
