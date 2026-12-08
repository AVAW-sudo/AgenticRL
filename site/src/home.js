/* 首页课程线路图：每章一站，颜色按所属部分；场景章画成换乘站。STATIONS / INTER 由构建写入：[章名, 一句话, 颜色, 文件]。 */
const cmetro = document.getElementById('cmetro');
if (cmetro && typeof STATIONS !== 'undefined') {
  watchWidth(cmetro, () => drawMetro(cmetro, STATIONS, { href: i => STATIONS[i][3], inter: INTER, label: '课程线路图' }));
}
