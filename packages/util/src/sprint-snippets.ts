// everyday C, deliberately not solutions to 42 projects
export const sprintSnippets: string[] = [
  `int main(void)
{
\twrite(1, "hello\\n", 6);
\treturn (0);
}`,
  `typedef struct s_point
{
\tint x;
\tint y;
}\tt_point;`,
  `while (i < size)
{
\tsum += tab[i];
\ti++;
}`,
  `buffer = malloc(sizeof(char) * (len + 1));
if (!buffer)
\treturn (NULL);
buffer[len] = '\\0';`,
  `while (node != NULL)
{
\tnext = node->next;
\tfree(node);
\tnode = next;
}`,
  `fd = open(path, O_RDONLY);
if (fd < 0)
{
\tperror("open");
\texit(EXIT_FAILURE);
}`,
  `#ifndef COUNTER_H
# define COUNTER_H
# include <stddef.h>
# define MAX_COUNT 42
#endif`,
  `pid = fork();
if (pid == 0)
\texecve(cmd, argv, envp);
waitpid(pid, &status, 0);`,
  `pthread_mutex_lock(&data->lock);
data->count++;
pthread_mutex_unlock(&data->lock);`,
  `for (int y = 0; y < HEIGHT; y++)
\tfor (int x = 0; x < WIDTH; x++)
\t\tgrid[y][x] = '.';`,
  `if (value >= 0 && value <= 9)
\tdigit = value + '0';
else
\tdigit = value - 10 + 'a';`,
  `int *cursor = &values[0];
while (cursor < values + count)
\tprintf("%d\\n", *cursor++);`,
];
